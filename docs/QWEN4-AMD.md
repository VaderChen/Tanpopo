# 在 Radeon 8060S 執行 Qwen4-35B-A3B

兩台 Ubuntu 24.04、Ryzen AI Max+ 395／Radeon 8060S 主機使用 Unsloth UD-Q4_K_M 的兩個 GGUF 分片與 `mmproj-F16.gguf`。將三個檔案放在同一個模型子目錄，在 Tanpopo 選取第一個分片與視覺投影。[模型檔案](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF/tree/85a51187d937d87d799be9a10fa30732ee31432c)

## 安裝引擎

以發行頁的 SHA256SUMS 校驗 Linux x64 ZIP 與 `-qwen4-vulkan-gfx1151.tar.gz`。這個獨立引擎針對上述 CPU 原生編譯，含 Tanpopo 的 API 金鑰與 IP 白名單支援。全新安裝可在解壓 Linux ZIP 的程式目錄下執行以下命令。既有安裝請先停止模型並備份現用引擎及自訂啟動器，再選擇是否替換。

```sh
tar -xzf /path/to/Tanpopo-1.26.1204-build-1535-qwen4-vulkan-gfx1151.tar.gz
(cd qwen4-vulkan-gfx1151 && sha256sum -c SHA256SUMS)
mkdir -p llama-runtime/prebuilt/linux-amd64/bin
install -m 755 qwen4-vulkan-gfx1151/bin/llama-server llama-runtime/prebuilt/linux-amd64/bin/llama-server
llama-runtime/prebuilt/linux-amd64/bin/llama-server --list-devices
```

## 啟動參數

在 llama-server 啟動設定選 786432 context、99 個 GPU 層，開啟 mmap，關閉 KV Cache 量化與 DFlash。內嵌 MTP 使用主模型的預測層。額外參數如下，張量規則中的反斜線須保留。

```text
--device Vulkan0 --parallel 1 --batch-size 1024 --ubatch-size 256 --jinja --override-tensor per_layer_token_embd\.weight=CPU --spec-type draft-mtp --spec-draft-n-max 3
```

模型原生上下文為 1,048,576 tokens。兩站在 768K 均已驗證 `/v1/models`、`/slots` 與短文字推論。72.2 與 78.8 tokens/s 為兩站 64K 設定下相同提示、每次生成 96 tokens、暖機後三次的中位數。768K 接近滿載時的速度與記憶體使用量尚待量測。

## 從原始碼重建

在相容主機安裝 C++ 編譯器、CMake、Vulkan 開發套件與 glslc。下載 llama.cpp 的 b12974 原始碼後，在其根目錄套用引擎附件內的修補並建置。[上游原始碼](https://github.com/ggml-org/llama.cpp/tree/b12974)

```sh
patch -p1 < /path/to/qwen4-vulkan-gfx1151/tanpopo-access.patch
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release -DGGML_VULKAN=ON -DGGML_NATIVE=ON -DBUILD_SHARED_LIBS=OFF -DLLAMA_BUILD_SERVER=ON -DLLAMA_BUILD_UI=OFF -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF
cmake --build build --target llama-server -j
```
