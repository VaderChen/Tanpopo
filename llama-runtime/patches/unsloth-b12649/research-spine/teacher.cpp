// 離線擷取已確認前綴的特徵和主模型分布。每行輸入是一個固定提示。
#include "llama.h"
#include "ggml-backend.h"
#include <algorithm>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <numeric>
#include <stdexcept>
#include <vector>

template<class T> void save(std::ostream & out, const T * data, size_t n) {
    out.write(reinterpret_cast<const char *>(data), sizeof(T) * n);
}

int main(int argc, char ** argv) try {
    if (argc != 5) throw std::runtime_error("需要主模型、提示檔、全新輸出目錄與生成長度");
    const int limit = std::stoi(argv[4]);
    if (limit < 8 || limit > 512) throw std::runtime_error("生成長度應為 8 到 512");
    std::ifstream prompts(argv[2]);
    if (!prompts || !std::filesystem::create_directory(argv[3])) throw std::runtime_error("無法開啟輸入或建立全新資料目錄");
    llama_backend_init();
    ggml_backend_load_all();
    auto mp = llama_model_default_params();
    mp.n_gpu_layers = 99;
    auto * model = llama_model_load_from_file(argv[1], mp);
    if (!model || llama_model_n_layer(model) != 48 || llama_model_n_embd(model) != 2304) throw std::runtime_error("主模型與 Inkling DSpark 不相容");
    const auto * vocab = llama_model_get_vocab(model);
    const int size = llama_vocab_n_tokens(vocab);
    auto cp = llama_context_default_params();
    cp.n_ctx = 2048;
    cp.n_batch = 32;
    cp.n_ubatch = 32;
    cp.n_threads = cp.n_threads_batch = 8;
    auto * ctx = llama_init_from_model(model, cp);
    if (!ctx) throw std::runtime_error("無法建立主模型 context");
    const int taps[] = {5, 23, 41, 48};
    for (int layer : taps) llama_set_embeddings_layer_inp(ctx, layer, true);
    int example = 0;
    std::vector<int32_t> indices(size);
    for (std::string line; std::getline(prompts, line);) {
        if (line.empty()) continue;
        std::vector<llama_token> tokens(line.size()+16);
        const int count = llama_tokenize(vocab,line.data(),line.size(),tokens.data(),tokens.size(),true,false);
        if (count < 1 || count+limit > 2048) throw std::runtime_error("提示長度不適用");
        llama_memory_clear(llama_get_memory(ctx),true);
        std::ofstream out(std::filesystem::path(argv[3])/(std::to_string(example++)+".bin"),std::ios::binary);
        out.exceptions(std::ios::badbit | std::ios::failbit);
        const uint32_t header[] = {0x31504e49u, uint32_t(count), 2304, 4, 32};
        save(out,header,5);
        llama_token token = tokens[0];
        for (int pos = 0; pos < count + limit; ++pos) {
            if (pos < count) token = tokens[pos];
            else if (llama_vocab_is_eog(vocab,token)) break;
            auto batch = llama_batch_get_one(&token,1);
            if (llama_decode(ctx,batch) != 0) throw std::runtime_error("主模型解碼失敗");
            const float * logits = llama_get_logits_ith(ctx,-1);
            std::iota(indices.begin(),indices.end(),0);
            std::partial_sort(indices.begin(),indices.begin()+32,indices.end(),[&](int a,int b){return logits[a] > logits[b];});
            save(out,&token,1);
            for (int layer : taps) {
                const float * row = llama_get_embeddings_layer_inp(ctx,layer);
                if (!row) throw std::runtime_error("缺少主模型特徵");
                save(out,row,2304);
            }
            save(out,indices.data(),32);
            for (int k=0;k<32;++k) save(out,logits+indices[k],1);
            token = indices.front();
        }
        out.close();
    }
    llama_free(ctx);
    llama_model_free(model);
    llama_backend_free();
    if (!example) throw std::runtime_error("沒有提示");
    return 0;
} catch (const std::exception & e) {
    std::cerr << e.what() << '\n';
    return 1;
}
