// Inkling 草稿的相鄰位置注入算子。使用合成輸入在 CPU 比對 GGML 與純量參考值。
#include "ggml-cpp.h"
#include "ggml-cpu.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <stdexcept>
#include <vector>

namespace {
constexpr int width = 2304, slots = 8, blocks = 2;
constexpr float epsilon = 1e-6f;

struct Bridge {
    ggml_tensor * norm;
    ggml_tensor * down;
    ggml_tensor * up;
};

ggml_tensor * inject(ggml_context * ctx, ggml_tensor * x, const Bridge & bridge) {
    const auto hidden = x->ne[0], positions = x->ne[1], sequences = x->ne[2];
    const auto rows = [&](int64_t first, int64_t count) {
        return ggml_view_3d(ctx, x, hidden, count, sequences, x->nb[1], x->nb[2], first * x->nb[1]);
    };
    auto * preceding = ggml_cont_2d(ctx, rows(0, positions - 1), hidden, (positions - 1) * sequences);
    auto * normed = ggml_mul(ctx, ggml_rms_norm(ctx, preceding, epsilon), bridge.norm);
    auto * message = ggml_mul_mat(ctx, bridge.up, ggml_silu(ctx, ggml_mul_mat(ctx, bridge.down, normed)));
    auto * updated = ggml_add(ctx, rows(1, positions - 1), ggml_reshape_3d(ctx, message, hidden, positions - 1, sequences));
    return ggml_concat(ctx, rows(0, 1), updated, 1);
}

float * values(ggml_tensor * tensor) { return ggml_get_data_f32(tensor); }

// 稀疏測試矩陣讓每個輸出維度有獨立可算的參考值。兩個邊界使用不同的索引。
int source_column(int channel, int layer) { return (37 * channel + 11 * layer) % width; }
int rank_channel(int column, int layer, int rank) { return (13 * column + 3 * layer) % rank; }
float norm_scale(int column) { return 0.9f + float(column % 13) / 50.0f; }
float up_scale(int layer) { return 0.03f * float(layer + 1); }

std::vector<float> reference(const std::vector<float> & x, int layer, int rank) {
    auto result = x;
    for (int block = 0; block < blocks; ++block) {
        for (int slot = 1; slot < slots; ++slot) {
            const auto row = (block * slots + slot) * width;
            const float * prev = x.data() + row - width;
            double sum = 0;
            for (int i = 0; i < width; ++i) { sum += double(prev[i]) * prev[i]; }
            const double rms = std::sqrt(sum / width + epsilon);
            for (int i = 0; i < width; ++i) {
                const int j = source_column(rank_channel(i, layer, rank), layer);
                const double y = 0.5 * norm_scale(j) * prev[j] / rms;
                result[row + i] += float(up_scale(layer) * y / (1.0 + std::exp(-y)));
            }
        }
    }
    return result;
}

void verify(int rank) {
    ggml_context_ptr ctx(ggml_init({64u << 20, nullptr, false}));
    if (!ctx) { throw std::runtime_error("GGML 初始化失敗"); }
    auto * x = ggml_new_tensor_3d(ctx.get(), GGML_TYPE_F32, width, slots, blocks);
    const size_t count = ggml_nelements(x);
    auto * state = x;
    Bridge bridges[2];
    for (int layer = 0; layer < 2; ++layer) {
        auto & b = bridges[layer];
        b.norm = ggml_new_tensor_1d(ctx.get(), GGML_TYPE_F32, width);
        b.down = ggml_new_tensor_2d(ctx.get(), GGML_TYPE_F32, width, rank);
        b.up   = ggml_new_tensor_2d(ctx.get(), GGML_TYPE_F32, rank, width);
        for (int i = 0; i < width; ++i) { values(b.norm)[i] = norm_scale(i); }
        std::fill_n(values(b.down), width * rank, 0.0f);
        std::fill_n(values(b.up), width * rank, 0.0f);
        for (int r = 0; r < rank; ++r) { values(b.down)[r * width + source_column(r, layer)] = 0.5f; }
        state = inject(ctx.get(), state, b);
    }
    auto * graph = ggml_new_graph(ctx.get());
    ggml_build_forward_expand(graph, state);
    const auto compute = [&] {
        if (ggml_graph_compute_with_ctx(ctx.get(), graph, 2) != GGML_STATUS_SUCCESS) {
            throw std::runtime_error("GGML 計算失敗");
        }
    };
    std::vector<float> input(count);
    for (size_t i = 0; i < count; ++i) {
        input[i] = float(std::sin(0.011 * (1 + i % width) * (1 + i / width)) + 0.17 * (i / width));
    }
    std::copy(input.begin(), input.end(), values(x));
    compute();
    if (std::memcmp(values(state), input.data(), count * sizeof(float)) != 0) {
        throw std::runtime_error("零初始化改變了輸出");
    }

    for (int layer = 0; layer < 2; ++layer) {
        for (int i = 0; i < width; ++i) {
            values(bridges[layer].up)[i * rank + rank_channel(i, layer, rank)] = up_scale(layer);
        }
    }
    compute();
    const auto expected = reference(reference(input, 0, rank), 1, rank);
    const std::vector<float> output(values(state), values(state) + count);
    float max_error = 0;
    for (size_t i = 0; i < count; ++i) {
        if (!std::isfinite(output[i])) { throw std::runtime_error("算子產生非有限值"); }
        max_error = std::max(max_error, std::abs(output[i] - expected[i]));
    }
    if (max_error > 2e-5f || output == input) { throw std::runtime_error("非零注入與純量參考不符"); }
    const size_t block_size = slots * width;
    for (int block = 0; block < blocks; ++block) {
        const auto at = block * block_size;
        if (std::memcmp(output.data() + at, input.data() + at, width * sizeof(float)) != 0) {
            throw std::runtime_error("注入改變了錨點");
        }
    }
    std::fill_n(values(x), block_size, -19.0f);
    compute();
    if (std::memcmp(values(state) + block_size, output.data() + block_size, block_size * sizeof(float)) != 0) {
        throw std::runtime_error("第一個區塊污染了第二個區塊");
    }
    std::printf("rank=%d 通過，最大絕對誤差 %.9g\n", rank, double(max_error));
}
} // namespace

int main() {
    try {
        verify(64);
        verify(256);
        return 0;
    } catch (const std::exception & e) {
        std::fprintf(stderr, "%s\n", e.what());
        return 1;
    }
}
