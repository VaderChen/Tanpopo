#include "ggml-backend.h"
#include "ggml.h"

#include <cstdint>

int main() {
    ggml_context * ctx = ggml_init({2 * ggml_tensor_overhead(), nullptr, true});
    GGML_ASSERT(ctx);
    auto * empty = ggml_new_tensor_1d(ctx, GGML_TYPE_I32, 0);
    auto * values = ggml_new_tensor_1d(ctx, GGML_TYPE_I32, 2);

    auto buft = ggml_backend_cpu_buffer_type();
    auto empty_buf = ggml_backend_buft_alloc_buffer(buft, 0);
    auto values_buf = ggml_backend_buft_alloc_buffer(buft, 2 * sizeof(int32_t));
    GGML_ASSERT(ggml_backend_tensor_alloc(empty_buf, empty, nullptr) == GGML_STATUS_SUCCESS);
    GGML_ASSERT(ggml_backend_tensor_alloc(values_buf, values, ggml_backend_buffer_get_base(values_buf)) == GGML_STATUS_SUCCESS);
    GGML_ASSERT(empty->buffer && !empty->data);

    const size_t word = sizeof(int32_t);
    ggml_tensor * tensors[] = {empty, values, empty, values, empty};
    const size_t offsets[] = {0, word, 0, 0, 0};
    const size_t sizes[] = {0, word, 0, word, 0};
    const size_t host_offsets[] = {0, 0, 0, 2 * word, 0};
    const int32_t original[] = {11, 22};
    int32_t output[] = {-1, -1, -1};
    ggml_backend_tensor_set(values, original, 0, sizeof(original));
    ggml_backend_tensor_get_n(tensors, output, offsets, sizes, host_offsets, 5);
    GGML_ASSERT(output[0] == 22 && output[1] == -1 && output[2] == 11);

    const int32_t replacement[] = {33, 0, 44};
    ggml_backend_tensor_set_n(tensors, replacement, offsets, sizes, host_offsets, 5);
    ggml_backend_tensor_get(values, output, 0, sizeof(original));
    GGML_ASSERT(output[0] == 44 && output[1] == 33);

    const size_t zero = 0;
    ggml_backend_tensor_get_n(&empty, nullptr, &zero, &zero, &zero, 1);
    ggml_backend_tensor_set_n(&empty, nullptr, &zero, &zero, &zero, 1);
    ggml_backend_buffer_free(values_buf);
    ggml_backend_buffer_free(empty_buf);
    ggml_free(ctx);
}
