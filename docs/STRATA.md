# Apple Silicon 上的大模型磁碟分頁

Tanpopo 使用 [Strata Control](https://github.com/Niko1221/Strata) 0.1.80 的記憶體規劃結果選擇啟動參數。Strata Metal 是獨立引擎。兩個推論後端各自實作磁碟讀取，執行時無須 Python，也不會呼叫 Strata Metal。

## 使用方式

1. 將模型目錄設為存放 GGUF 子目錄與 MLX 模型資料夾的上層。使用含此修改的 Tanpopo、mlx-server 和 llama-server。單獨更新網頁無法支援新的權重格式。
2. 停止目前模型，再選引擎和模型。llama.cpp 選 GGUF 的第一片，MLX 優先選原生 4bit 資料夾。Qwen4 的 MLX 路徑目前僅支援文字。
3. 若有符合目前引擎且名稱為 `[自動] 模型相對路徑` 或 `[自動 mmap] 模型相對路徑` 的站台設定，優先採用。其餘情況下，開啟自動效能校準後，換模型會優先取同一模型路徑、硬體、引擎、變體與參數簽章相符的最高中位數紀錄。若直接用新權重覆蓋同一路徑，請重新校準。停用自動校準或沒有有效紀錄時，依序使用合適的模型預設與通用設定。仍可手選啟動參數。
4. 低記憶體環境建議先使用 4096 context，單一請求。連續重複相同提示會重用快取。衡量實際速度時應另測不同提示、首字延遲與長文。

## 引擎與限制

- MLX 使用 1024 MiB 權重快取與 16 MiB 分塊。常用主幹留在記憶體，按需讀取 MoE 專家與 Qwen4 分層嵌入。只有原生 MLX 或已有轉換快取的相符模型才自動選分頁。權重快取上限不包含常駐權重、KV 和運算暫存。
- llama.cpp 使用 mmap、lazy mode、CPU 專家、停用 repack 和暖機。指定 CPU 專家時關閉自動 fit，此時沒有 fit-target 保留量。兩套分頁預設選用 Q8 KV，可手動取消。Q8 KV 和模型權重量化是兩個獨立選項。參見 [llama.cpp MoE 記憶體說明](https://github.com/ggml-org/llama.cpp/blob/master/docs/moe-cache.md)。
- 分頁仍受儲存速度、系統負載和工作集影響。建議用本機 SSD 並保留記憶體保護。測試的 Inkling UD-Q4_K_XL 不符合 Strata Metal DFlash2 的 SQ-20 格式條件。這兩個分頁預設都不會自動載入草稿。Tanpopo 的推測解碼和 KV 量化不能同時開啟。

## 重建規劃表

將 macOS arm64 版 Strata Control 0.1.80 解壓至專案下的 `.local-strata`，確認該目錄含 `strata_control` 和 `python/bin/python3`。在專案根目錄執行下列命令。

```sh
.local-strata/python/bin/python3 scripts/strata-plans.py
go test ./...
node --test tests/*.cjs
```

表中的門檻是 4K、無草稿的 GGUF 放置估算。MLX 借用此估算並檢查模型檔案大小。Q8 權重僅做容量估算，未驗證可執行性。新量化檔名或不同 Strata 版本需要重新核對規劃。參見 [Strata Mac 實測條件](https://github.com/Niko1221/Strata/blob/main/docs/MAC.md)。

## M4 16 GiB 上的 Qwen4 4-bit 對照

參考 [Splash](https://github.com/incoai/splash) 對專家與 PLE 分開處理的設計。Tanpopo MLX 保留固定總額，使用雙向串列管理可逐出的權重，讓重複用到的專家有第二次保留機會。一次性 PLE 查表不享有這項優先權。量化專家依分塊上限合批，每批最多 32 個，運算完成才解除鎖定。單個專家太大時仍採分塊計算。這條路徑無須 Splash 或草稿模型。

本機對照用兩題不同的中文問題、溫度 0、每題 48 個輸出 token、單一請求，關閉思考。兩題的輸入各為 30 和 34 個 token。GGUF 用 UD-Q4_K_XL、Q8 KV 和 4 執行緒。MLX 與 Splash 共用 mlx-community/Qwen4-35B-A3B-4bit。下表採引擎各自回報的生成速度，總時間從送出請求至收到完整回覆，排除模型載入。各引擎的計時口徑、權重量化、提示快取和 KV 格式有所不同。每組僅兩題，並非長文或品質基準。

| 引擎 | 第一題 tok/s | 第二題 tok/s | 第一題總秒數 | 第二題總秒數 |
| --- | ---: | ---: | ---: | ---: |
| llama.cpp 4K | 1.26 | 1.18 | 76.31 | 68.84 |
| llama.cpp 2K | 1.01 | 1.27 | 88.02 | 72.77 |
| MLX 4K，1 GiB，逐專家運算與串列快取 | 1.66 | 1.46 | 44.52 | 48.13 |
| MLX 4K，1 GiB，批次運算與專家優先保留 | 2.77 | 2.59 | 26.13 | 26.65 |
| MLX 4K，4 GiB，批次運算與專家優先保留 | 2.86 | 2.77 | 26.08 | 24.79 |
| Splash 1.8.1 4K，DFlash2 | 2.40 | 3.10 | 25.47 | 20.85 |

MLX 預設保留 1 GiB 權重快取。若有充足記憶體，可複製預設並將 `--disk-cache-mb 1024` 改為 `--disk-cache-mb 4096`，保留 `--disk-tile-mb 16 --prefill-step-size 64`。上述兩題合計只縮短約 1.9 秒。

Splash 為外部獨立引擎。自動配置在本機暖機時觸發記憶體保護。改用下列參數通過測試，無須改動系統的 wired memory 限制。先停止其他模型，將 MODELS 設為本機模型目錄，並備妥 [incoai 的 DFlash2 草稿](https://huggingface.co/incoai/Qwen4-35B-A3B-DFlash2)。

```sh
splash serve --model local/qwen4 --model-dir "$MODELS/Qwen4-35B-A3B-4bit" \
  --draft-model "$MODELS/Qwen4-35B-A3B-DFlash2" --offline --language-only \
  --host 127.0.0.1 --port 18089 --max-context 4096 --max-concurrent-requests 1 \
  --max-memory 8G --expert-memory 3G --ple-memory 64M --kv-format int8 --cached-states int8
```

已啟動本機 OpenAI 相容服務時，可用下列命令複測相同兩題。MLX 啟動參數請加入 `--no-thinking`。腳本量的是第一段串流回應與端到端速度，純生成速度另見引擎日誌。

```sh
python3 scripts/benchmark-q4.py Qwen4-35B-A3B-4bit --port 18083
```
