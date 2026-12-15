# 生圖與生文共用 API

在「生圖」分頁選擇模型後，Tanpopo 會帶入步數與引擎參數。首次安裝需自行準備相容的生圖執行檔、函式庫與模型權重。一般發行包與另附的 gfx1151 文字引擎均未包含這些檔案。

## 安裝位置

以 `agent.properties` 所在目錄為根目錄。macOS App 預設為 `~/Library/Application Support/Tanpopo`。Linux 與 Windows 可攜版通常為啟動目錄。請先停止 Tanpopo，按以下相對路徑放入檔案，完成後重新啟動。只安裝要使用的模型即可。

```text
image-runtime/
  vulkan/
    sd-cli
    sd-server
    libggml-vulkan.so
  models/
    qwen-image-2.1-turbo/
      qwen-image-2.1-turbo-Q4_K_M.gguf
      Qwen3-VL-8B-Instruct-UD-Q4_K_XL.gguf
      qwen_image_2.1_vae_bf16.safetensors
    z-image-turbo/
      z_image_turbo-Q4_K.gguf
      Qwen3-4B-Q4_K_M.gguf
      ae.safetensors
```

- Vulkan 使用 [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp) 的 sd-cli 與同版依賴。Windows 使用 sd-cli.exe。Linux 可加裝支援 Unix socket 的 sd-server 以重用模型。8 步採 Euler、CFG 1、Flash Attention 與 EasyCache。Qwen-Image 2.1 Turbo 固定為 8 步。自訂步數或提示詞含 `<` 時改走單次程序。
- Apple Silicon 可選 MLX 或 Vulkan。實驗性 MLX 介面需要 `image-runtime/mlx/Image21CLI` 或 `image-runtime/mlx/ZImageCLI`，並將對應的完整 MLX 權重與 `model_index.json` 放在模型目錄的 `mlx/` 下。尚未在 Apple Silicon 實測生圖。
- Linux AMD 可在「設定 → AMD ROCm」獨立切換生文與生圖。需有可存取的 `/dev/kfd`。在根目錄的 `rocm-runtime/text/` 放置相容的 llama-server，在 `rocm-runtime/image/` 放置 sd-cli 和選用的 sd-server。各自需搭配同版 libggml-hip.so、相關動態庫與執行權限。共用 SDK 目錄為 `rocm-runtime/sdk/_rocm_sdk_core` 及 `rocm-runtime/sdk/_rocm_sdk_libraries`，裝置函式庫需匹配 GPU。生文需使用標準 GGUF 與共用入口，於下次載入生效。生圖於下一筆請求生效。切換後若引擎缺失，請關閉相應開關。
- 初次使用請先設定模型 API 金鑰與來源限制。安裝生圖套件後，Tanpopo 接管設定的公開埠，將文字請求轉送至本機回環埠。埠號與監聽位址變更後請重新啟動。先啟動一次文字模型，才有可在生圖後按需載入的文字設定。

## 產生一張圖片

```sh
curl --fail-with-body http://127.0.0.1:8080/v1/images/generations \
  -H "Authorization: Bearer $TANPOPO_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"model":"z-image-turbo","prompt":"A blue ceramic teapot","size":"512x512","steps":8,"seed":42,"response_format":"b64_json"}' \
  -o image.json
```

回應的 `data[0].b64_json` 為 Base64 編碼的 PNG。每筆限一張，寬高各為 256 至 1024 之間的 32 倍數。另一個模型 ID 為 `qwen-image-2.1-turbo`。同時送出第二筆生圖請求可能收到 HTTP 409。

生文與生圖互斥。生圖會卸載文字模型，完成後不自動恢復。查詢 `GET /v1/models` 不觸發載入。下一筆文字生成請求才會釋放常駐生圖程序並載入先前的文字模型。切換引擎或模型會重新載入，首張耗時通常較長。

## Radeon 8060S 實測

Linux、ROCm、512 × 512、8 步、EasyCache，從本機送出 HTTP 請求計至收到 JSON。兩張使用相同提示與不同種子。以下為單次觀察，未計算多輪中位數。

| 模型 | 首張 | 同模型第二張 |
| --- | ---: | ---: |
| Z-Image Turbo | 6.88 秒 | 5.08 秒 |
| Qwen-Image 2.1 Turbo | 8.24 秒 | 6.39 秒 |

同站 Z-Image Turbo 使用 Vulkan 時分別為 8.14 和 6.46 秒。實際時間受前一個模型、驅動、解析度及提示詞影響。
