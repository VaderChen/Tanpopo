#include "ggml-alloc.h"
#include "ggml-backend.h"
#include "../ggml/src/ggml-backend-impl.h"

#include <cstdint>
#include <initializer_list>

int main() {
    ggml_backend_buffer_type buft = *ggml_backend_cpu_buffer_type();
    buft.iface.get_max_size = [](ggml_backend_buffer_type_t type) {
        return 2 * ggml_backend_buft_get_alignment(type);
    };
    const size_t preferred_size = ggml_backend_buft_get_max_size(&buft);
    const int64_t words = preferred_size / sizeof(int32_t) + 1;
    ggml_context * ctx = ggml_init({6 * ggml_tensor_overhead(), nullptr, true});
    GGML_ASSERT(ctx);

    auto * small = ggml_new_tensor_1d(ctx, GGML_TYPE_I32, 1);
    auto * first = ggml_new_tensor_1d(ctx, GGML_TYPE_I32, words);
    auto * first_view = ggml_view_1d(ctx, first, 1, 0);
    auto * last = ggml_new_tensor_1d(ctx, GGML_TYPE_I32, words);
    auto * last_head = ggml_view_1d(ctx, last, 1, 0);
    auto * last_tail = ggml_view_1d(ctx, last, 1, (words - 1) * sizeof(int32_t));
    auto buf = ggml_backend_alloc_ctx_tensors_from_buft(ctx, &buft);
    GGML_ASSERT(buf && ggml_backend_buffer_is_multi_buffer(buf));
    GGML_ASSERT(small->buffer != first->buffer && first->buffer != last->buffer);
    for (auto * view : {first_view, last_head, last_tail}) {
        GGML_ASSERT(view->buffer && view->buffer == view->view_src->buffer);
        GGML_ASSERT(view->data == static_cast<uint8_t *>(view->view_src->data) + view->view_offs);
    }

    const int32_t expected[] = {123, 456};
    int32_t actual[] = {0, 0};
    ggml_backend_tensor_set(last, &expected[0], 0, sizeof(int32_t));
    ggml_backend_tensor_set(last, &expected[1], last_tail->view_offs, sizeof(int32_t));
    const ggml_tensor * views[] = {last_head, last_tail};
    const size_t offsets[] = {0, 0};
    const size_t sizes[] = {sizeof(int32_t), sizeof(int32_t)};
    const size_t host_offsets[] = {0, sizeof(int32_t)};
    ggml_backend_tensor_get_n(views, actual, offsets, sizes, host_offsets, 2);
    GGML_ASSERT(actual[0] == expected[0] && actual[1] == expected[1]);
    ggml_backend_buffer_free(buf);
    ggml_free(ctx);
}
