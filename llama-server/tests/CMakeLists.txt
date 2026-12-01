# 保留上游架構 Smoke 測試，不下載權重，也不依賴 Python。
find_package(Threads REQUIRED)
llama_add_compile_flags()
add_executable(test-llama-archs test-llama-archs.cpp)
target_compile_features(test-llama-archs PRIVATE cxx_std_17)
target_link_libraries(test-llama-archs PRIVATE llama-common)
add_test(NAME inkling2-loop-smoke COMMAND test-llama-archs -a ^inkling2_loop$ -s 1)

add_executable(test-backend-empty-transfers test-backend-empty-transfers.cpp)
target_link_libraries(test-backend-empty-transfers PRIVATE ggml-base)
add_test(NAME backend-empty-transfers COMMAND test-backend-empty-transfers)

add_executable(test-backend-buffer-views test-backend-buffer-views.cpp)
target_link_libraries(test-backend-buffer-views PRIVATE ggml-base)
add_test(NAME backend-buffer-views COMMAND test-backend-buffer-views)
