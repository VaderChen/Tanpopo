# Linux 上的 Inkling Vulkan 引擎

## 使用 Radeon 8060S 的獨立引擎

AMD Ryzen AI Max+ 395 與 Radeon 8060S（gfx1151）使用者可從 GitHub Release 下載檔名結尾為 `-inkling-vulkan-gfx1151.tar.gz` 的附件。這個原生 CPU 建置在 Ubuntu 24.04 x86_64、Mesa RADV 上驗證。其他 CPU 與 GPU 可依原始碼重建。主模型及草稿需自行下載。[來源與重建指南](https://github.com/VaderChen/Tanpopo/tree/v1.26.1202-build-1004/llama-runtime/patches/unsloth-b12649)

本版引擎可使用原廠 Q8_0 DSpark 或本次訓練的跨層草稿。它需要 Vulkan loader、libgomp、glibc 2.38 與提供 `GLIBCXX_3.4.32` 的 libstdc++。Local_AMD1 在 1M 配置下量到跨層版英文 27.34 tokens/s，原版 27.92。部署時可依自己的提示對照。公開建置以 8K 單槽通過文字、圖片與草稿接受測試。[發行檔驗證](https://github.com/VaderChen/Tanpopo/blob/v1.26.1202-build-1004/docs/validation/inkling-spine-gfx1151-release-2026-12-02.json) · [逐題實測](https://github.com/VaderChen/Tanpopo/blob/v1.26.1202-build-1004/docs/validation/local-amd1-inkling-spine-2026-12-02.json)

### 套用跨層草稿差異檔

下載 Release 的 `-inkling-dspark-adjacent.patch.zst` 與指定版本的原廠 DSpark Q8_0 檔案。使用下列命令產生新 GGUF，原檔可繼續作為速度對照。主模型選 Inkling-2-Mini UD-Q4_K_XL，啟動時將下方的 `DRAFT` 指向新 GGUF。[原版草稿](https://huggingface.co/unsloth/Inkling-2-Mini-GGUF/blob/45fd08764f2b0bf16b03a5483a80e5c7aaec8772/dspark-Inkling-2-Mini-Q8_0.gguf) · [Release 附件與摘要](https://github.com/VaderChen/Tanpopo/releases/tag/v1.26.1202-build-1004)

```bash
set -e
base=dspark-Inkling-2-Mini-Q8_0.gguf
delta=Tanpopo-1.26.1202-build-1004-inkling-dspark-adjacent.patch.zst
out=dspark-Inkling-2-Mini-Q8_0-adjacent.gguf
echo "2ec78510da837e8fc3be54a14757a0c5fbd2d8d9e85a0d92853fafdf674f3773  $base" | sha256sum -c -
echo "2d36bd465ea4e6c99a88fe658ab77667454339ae4e585c4be973870ae3fd5be8  $delta" | sha256sum -c -
zstd -d --long=29 --patch-from="$base" "$delta" -o "$out"
echo "39e4ce07b8bbc6a86d65e020f994f6a91cecf79e9d961986346af66341ac6f40  $out" | sha256sum -c -
```

解壓後在 `Tanpopo-Inkling-Vulkan-gfx1151` 目錄執行下列指令。將兩個模型變數設為本機 GGUF 檔案的完整路徑。此範例使用 8,192 tokens 的單槽視窗，服務位於本機 8080。

```bash
sha256sum -c SHA256SUMS
MODEL=/path/to/Inkling-2-Mini-UD-Q4_K_XL.gguf
DRAFT=/path/to/dspark-Inkling-2-Mini-Q8_0.gguf
TANPOPO_DSPARK_ADAPTIVE=1 ./bin/llama-server \
  --model "$MODEL" --model-draft "$DRAFT" --spec-type draft-dspark \
  --spec-draft-n-max 7 --spec-draft-p-min 0 --parallel 1 --ctx-size 8192 \
  --host 127.0.0.1 --port 8080
```

## 保留既有 Tanpopo 站台設定

Linux 套件更新會替換 Tanpopo 安裝目錄。已設置專用引擎的站台，可把 `scripts/inkling-runtime/` 中的 `restore-inkling-runtimes.sh` 和 `launch-inkling-profile.sh` 放在應用程式外的永久引擎目錄，與 `unsloth-b12649-mix-c7059d6-rocm-gfx1151` 和 `unsloth-b12649-mix-c7059d6-vulkan-kvfix` 兩個既有版本並排。`models` 與永久引擎目錄位於同一層。

## 更新後還原

在永久引擎目錄執行下列命令。參數可指向隔離安裝目錄。省略時預設採用同層的 `Tanpopo`。

```bash
./restore-inkling-runtimes.sh /path/to/Tanpopo
```

執行完成後，可經由 Tanpopo 啟動已儲存的設定。原本的 `--tanpopo-inkling-rocm-12649`、`--tanpopo-inkling-vulkan-12649` 及一般套件引擎均可使用。原有站台若也啟用過 b12588 的 `--tanpopo-unsloth-inkling`，可將現有 `unsloth-b12588-mix-c0c3de8` 目錄一起保存在永久目錄。還原程序會辨識舊版站台啟動器、保留套件 ELF，並以原子更名切換入口。重複執行會先檢查既有結果。

## 模型專用設定

在永久目錄的 `profiles` 下建立 `<標記名稱>.conf`。通用 Vulkan 標記使用 `--tanpopo-vulkan-<名稱>`，既有 Inkling 設定仍可沿用舊標記。例如 `tanpopo-inkling-vulkan-dspark-gate.conf` 對應第一個啟動參數 `--tanpopo-inkling-vulkan-dspark-gate`。每行一個欄位，不使用引號或 shell 展開。

| 欄位 | 內容 |
| --- | --- |
| `engine`、`engine_sha256` | 永久目錄內引擎的相對路徑及 SHA-256 |
| `model` | 已驗證主模型相對於 `models` 的路徑，必須與 Tanpopo 選定的本機檔案相同 |
| `draft`、`draft_sha256` | 與主模型配對的草稿在 `models` 下的相對路徑及 SHA-256 |
| `spec_type` | 草稿演算法可選 `draft-dspark` 或 `draft-dspine`。填寫時必須配對草稿檔與摘要，既有草稿設定預設使用 DSpark。 |
| `draft_n_max` | 每輪最多向主模型提出的草稿 token 數 |
| `draft_p_min` | 選填，介於 0 與 1 之間。DSpine 遇到候選信心低於此值就停止該輪提案，0 代表關閉此門檻。省略時沿用啟動參數或引擎預設值。 |
| `env` | 每行一個已支援的引擎環境變數，例如 `env=TANPOPO_DSPARK_ADAPTIVE=1` |

Local_AMD1 的 DSpark 自適應設定配對 Inkling-2-Mini UD-Q4_K_XL 主模型與同版本 Q8_0 草稿，該設定的第一個啟動標記為 `--tanpopo-inkling-vulkan-dspark-dot`，草稿長度依近期接受率選用 2、3、5 或 7。接受率持續偏低時，該請求剩餘步驟改用一般解碼。啟動器會驗證檔案、補上 `-md` 和所需的 `--spec-type`，再將 API 存取控制等參數傳給引擎。模型採用相對路徑，因此可在另一套相同結構的站台檢查設定。改選 `--tanpopo-inkling-vulkan-12649` 並移除 DSpark 模式參數，即可用原版 Vulkan 執行單主模型。

需要還原上一輪設定時，將站台啟動參數的第一個標記設回 `--tanpopo-inkling-vulkan-dspark-gate`，並將 `--spec-draft-n-max` 設為 3，再透過 Tanpopo 重新啟動。先前的引擎與草稿檔保存在永久目錄。

## 驗證

```bash
./launch-inkling-profile.sh --check-profile --tanpopo-inkling-vulkan-dspark-dot
bash smoke.sh
```

第一行會核對站台上的實際檔案。第二行使用 Linux、Bash、GNU coreutils、flock 與 C 編譯器，在暫存目錄模擬升級、還原、設定回退、草稿配對及參數傳遞，可在沒有 GPU 的 Linux 主機執行。

Qwen3.8-27B 的草稿格式、上游版本與 Local_AMD1 實測見 [DSpine 研究與部署](../../docs/DSPINE.md)。
