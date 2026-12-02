# Inkling-2-Mini

首次支援版本為 [Tanpopo 1.26.1123 build 1005](https://github.com/VaderChen/Tanpopo/releases/tag/v1.26.1123-build-1005)，發布於 2026-11-23。

## 支援範圍

Tanpopo 透過原生 `llama-server` 及 Apple Silicon 的 Swift `mlx-server` 支援 [Thinking Machines Inkling-2-Mini](https://huggingface.co/thinkingmachines/Inkling-2-Mini) 的文字與圖片推論。模型是 `inkling2_loop` 循環式 MoE，不能以 Qwen／Llama 的名稱別名載入。此整合不需要 Python。

| 路徑 | 狀態 |
| --- | --- |
| llama-server＋主線格式 GGUF | 已整合文字生成、聊天樣板與思考區段解析 |
| llama-server＋mmproj | 已整合圖片輸入 |
| mmap／CPU／GPU 混合載入 | 使用原生引擎通用路徑，另納入循環專家複製修正；效能與可用容量仍依硬體決定 |
| Swift MLX | 載入下列轉換好的 MLX safetensors，支援循環層、混合精度 MoE 與視覺塔 |
| Fast GGUF | 此模型使用 GGUF 時請選用 llama-server |
| TCP Ring／RDMA | 此次未加入此模型的分散推論支援 |
| DFlash／MTP | 此次未加入；官方 checkpoint 含 MTP 設定不代表目前引擎已可啟用 |

## Apple Silicon 上使用 MLX

從「模型下載」選擇 MLX，再開啟「常用模型」的 30B 級，點選 **Inkling 2 Mini · 4-bit MLX** 或 **8-bit MLX**。下載完成後，在「執行狀態」選擇 mlx-server 與該模型目錄，使用自動類型啟動。圖片處理參數取自模型目錄的 `config.json`。

兩個版本各有四個 safetensors 分片，權重共約 17.31 GB 與 18.09 GB。4-bit／8-bit 依發佈者對一般量化層的命名，路由專家仍保留混合精度。來源為 [MLX Community 4-bit](https://huggingface.co/mlx-community/Inkling-2-Mini-4bit) 與 [Pipe Network 8-bit](https://huggingface.co/pipenetwork/Inkling-2-Mini-MLX-8bit)。

Swift MLX 的文字生成已接入原廠 DSpark 草稿，可配對上述兩種主模型。選用跨層版時，在已套用本專案投影的 GGUF 草稿所在機器執行下列離線轉換，將產出的 `spine.safetensors` 放到原廠 DSpark 草稿目錄，與 `mtp.safetensors` 並列。轉換工具使用 `gguf`、`numpy` 與 `safetensors`，部署端由 Swift 讀取。原版 DSpark 只需要設定與原廠權重。[配對方式與啟動命令](DSPINE.md#swift-mlx-實驗模式)

```sh
python3 llama-runtime/patches/unsloth-b12649/research-spine/export_mlx.py \
  /models/Inkling-DSpark-with-spine.gguf /models/Inkling-DSpark/spine.safetensors
```

投影保留訓練時的來源位置與 GGUF 摘要。套用到 BF16 草稿與 MLX 量化主模型後的數值、接受率與速度仍待實測。


Swift 與 Metal 程式移植自 MIT 授權的 [mlx-swift-lm PR #821](https://github.com/ml-explore/mlx-swift-lm/pull/821)。文字模型及核心使用 `09d7821133ba`，影像與訊息框架解析使用 `ba8b1af3f5f1`，並適配專案的 mlx-swift 0.31.6、權重載入器與 OpenAI 相容 API。

## 搭配 llama-server 使用 GGUF

1. 從「系統設定 → 關於」選擇「更新並重新啟動」，或從本頁上方 Release 安裝對應平台的套件。
2. 到「模型下載」選取 GGUF 的 **Inkling 2 Mini · IQ4_NL**。快速選單使用 `ggml-org/Inkling-2-Mini-GGUF`，固定版本為 `e8a2cecf0e78914f07cc27b9be711a9b2c7561d9`。
3. 主模型選擇 `Inkling-2-Mini-IQ4_NL.gguf`；下載器會依既有附屬檔規則配對 mmproj。文字用途可以不載入 mmproj；圖片用途必須選擇同模型的投影檔。
4. 在執行狀態選取 **llama-server** 與 **Inkling-2-Mini（GGUF，8K）**，指定下載完成的主模型，按下「載入並啟動」。
5. 使用簡易對話或 OpenAI 相容的 `/v1/chat/completions`。思考區段由原生聊天解析器輸出，不需手動套用其他模型的 template。

IQ4_NL 主檔約 17.63 GB，Q8_0 mmproj 約 0.35 GB；這只是磁碟檔案大小，執行時還需要 KV Cache、attention 暫存與系統記憶體。不能以檔案大小當成最低 RAM 保證。首次使用先採 8K context、parallel 1、batch 128、ubatch 64，確認可運作後再調整。

官方標示的長 context 上限不代表本機硬體能直接配置。預設不啟用 MTP／DFlash，也不強制關閉模型思考。

### 其他 GGUF 發佈來源

支援一般 `.gguf` 與發佈者使用的 `.gguf_file` 別名。下載請求保留原始遠端路徑，僅在本機落盤時把 `.gguf_file` 改為 `.gguf`；分片與 mmproj 也使用相同規則。imatrix 校準檔不會混入主模型選單。

常用模型中的 **UD-Q4_K_XL** 與 **UD-Q8_K_XL** 固定使用 Unsloth 主線相容的 `Mainline_Support/`，該目錄的權重副檔名為 `.gguf_file`。這項副檔名處理不會改寫 tensor 或模型架構，也不會把第三方 fork 格式轉換成主線格式。首次使用建議採上方固定版本的 ggml-org 檔案。

### API 範例

```json
{
  "messages": [{"role": "user", "content": "請用一句繁體中文介紹自己。"}],
  "temperature": 0.2,
  "max_tokens": 256,
  "chat_template_kwargs": {"reasoning_effort": "low"},
  "stream": true
}
```

`reasoning_effort` 控制模型樣板的思考強度，不能保證完全沒有思考 Token。使用者可以在直接呼叫原生 API 時指定此值；不會因此修改其他模型的預設值。

### 多輪對話的 KV 快取

呼叫 `/v1/chat/completions` 時，保留前幾輪原始訊息與順序，讓引擎重用相同的 token 前綴。回應中的 `usage.prompt_tokens_details.cached_tokens` 是本次重用的輸入 token 數，除以 `usage.prompt_tokens` 就是這次請求的命中率。

Local_AMD1 的 1M 單槽設定使用 `--cache-ram 4096`，切換對話時可將先前的狀態保存在最多 4 GiB 的 RAM 中。重新啟動引擎會清空快取，單筆快照超過上限就會跳過保存。實測包含交錯對話、18K 長提示回訪及冷提示吞吐量。[站台驗證紀錄](validation/local-amd1-token-performance-2026-12-01.json)

### Local_AMD1 的自適應 DSpark

Ryzen AI Max+ 395／Radeon 8060S 的使用者可從本版 Release 下載獨立的 Linux x64 Vulkan 引擎。發行附件名稱結尾為 `-inkling-vulkan-gfx1151.tar.gz`，內含執行檔、SHA-256、授權與重建補丁。本版另外提供由原版 Q8_0 重建跨層草稿的差異檔。[操作說明](https://github.com/VaderChen/Tanpopo/blob/v1.26.1202-build-1004/scripts/inkling-runtime/README.md) · [前一版公開執行檔驗證](validation/inkling-gfx1151-release-2026-12-02.json)

以下測量使用 Local_AMD1 的 **Inkling-2-Mini（AMD Vulkan，1M，自適應 DSpark）** 啟動設定。站台目前使用本頁後段的 Inkling 跨層草稿。原版 DSpark 與 Qwen3.8-27B 的 DSpine 啟動設定均可選用。[DSpine 實測](DSPINE.md)

主模型為 UD-Q4_K_XL，搭配 F16 KV、同版本 Q8_0 草稿與 BF16 圖片投影器。每個請求從深度 2 開始。主模型接受率持續夠高時依序升到 3、5、7，接受率下降則縮短。深度 2 的最近 8 輪若合計最多接受 4 個草稿 token，該次請求便切回逐 token 生成。設定中的批次為 2,048、microbatch 為 256。本站執行檔以支援 Vulkan 整數點積的 shader 編譯器建置。[重建與草稿策略](../llama-runtime/patches/unsloth-b12649/README.md)

#### 深度 7 與上一版的實測

| 實機負載 | 上一版深度 3（tokens/s） | 本版（tokens/s） | 變化 |
| --- | ---: | ---: | ---: |
| 2,320 tokens 冷提示，輸入速度 | 355.5 | 363.6 | +2.3% |
| 18,016 tokens 冷提示，輸入速度 | 274.8 | 277.2 | +0.9% |
| 繁中索引說明，輸出速度 | 26.9 | 26.9 | 約 0% |
| 英文索引說明，輸出速度 | 27.4 | 27.5 | +0.2% |
| TypeScript 改寫，輸出速度 | 41.5 | 51.1 | +22.9% |
| 新寫 TypeScript 函式，輸出速度 | 42.8 | 43.7 | +1.9% |
| 規律 JSON，輸出速度 | 43.5 | 51.7 | +18.9% |

兩種設定各在兩次啟動後量測，表中列出中位數。短提示排除每次啟動的暖機樣本，長提示每次啟動各測一筆。18,016 tokens 冷提示從送出到收到首段文字的時間由 65.6 秒降至 65.1 秒。固定種子、零溫度下，兩個 TypeScript 測例與 JSON 的完整輸出 token 序列均與上一版相同，繁中與英文說明的措辭有變。另測 7 至 513 tokens 的九個草稿區塊與 microbatch 邊界案例，輸出逐 token 一致。

交錯回訪兩段對話時，長對話重用了 18,133／18,143 個輸入 tokens（99.94%），短對話重用了 1,621／1,631（99.39%），兩段均答對各自的參考碼。長對話首次的 prompt 處理為 65.40 秒，回訪為 0.35 秒。另通過 18,049 tokens 檢索、圖片辨色、工具呼叫與結構化 JSON。1M 是配置容量，本輪最長實測輸入約 18K tokens。[原始樣本與實機驗證](validation/local-amd1-token-performance-round3-2026-12-02.json)

#### 前一版與單主模型的實測

下表記錄上一輪測試。當時草稿上限為 3，用於比較啟用 DSpark 與只執行主模型的差異。

| 實機負載 | 單主模型（tokens/s） | 自適應 DSpark（tokens/s） | 與單主模型比較 |
| --- | ---: | ---: | --- |
| 繁中索引說明，輸出 | 29.3 | 26.6 | -9.1%，輸出 token 相異 |
| 英文索引說明，輸出 | 29.2 | 27.4 | -6.4%，輸出 token 相同 |
| TypeScript 改寫，輸出 | 28.5 | 41.3 | +44.9%，輸出 token 相同 |
| 新寫 TypeScript 函式，輸出 | 29.3 | 40.1 | +37.1%，輸出 token 相同 |
| 規律 JSON，輸出 | 29.3 | 42.2 | +44.4%，輸出 token 相同 |
| 2,320 tokens 冷提示，輸入 | 370.5 | 352.5 | -4.9%，首段文字 6.3 → 6.6 秒 |
| 18,016 tokens 冷提示，輸入 | 279.4 | 272.2 | -2.6%，首段文字 64.7 → 66.3 秒 |

這五個生成樣本採固定 seed、temperature 0，各生成 160 或 192 個 token。繁中題在持續提議草稿時只有 18.5 tokens/s；啟用低接受率停猜後為 26.6 tokens/s。需要單主模型的輸出序列或優先處理冷長提示時，可在「啟動參數」選擇 **Inkling-2-Mini（AMD Vulkan，1M，單主模型）**。

原先採自動 GPU 分層，曾在重啟後觀察到 VRAM 33.2 GB、GTT 15.3 GB，長對話的首次提示處理耗時 158.5 秒。正式設定固定 `--n-gpu-layers 99 --fit off`，實測該次重啟後 VRAM 63.4 GB、GTT 5.9 GB。此組參數依本站硬體與模型量測。

在 4 GiB 快取下交錯切換兩段對話，長對話回訪重用 18,163／18,173 個輸入 token（99.94%），短對話重用 1,581／1,591 個輸入 token（99.37%），兩者均答對各自的參考碼。長對話首次 prompt 處理耗時 66.7 秒，回訪時為 0.36 秒。18,049 tokens 的長提示檢索、圖片辨色與工具呼叫也通過。1M 為單槽配置容量，本輪實際送入最長的提示約為 18K tokens。[完整樣本、輸出雜湊與快取結果](validation/local-amd1-token-performance-round2-2026-12-01.json)

### DSpark 草稿的跨層傳遞

**可行性。** 可以在 Inkling 現有三層 DSpark 草稿的第 2、3 層前，讓每個位置讀取同一區塊前一個位置的隱藏狀態，再交給原有循環輸出頭產生候選 token。這兩處投影需要用 Inkling 的輸出訓練。2026-12-02 查到的公開 Inkling 草稿包括原廠 DSpark 與社群重新訓練的 DSpark，尚未找到已訓練好這兩處投影的權重。[原廠草稿設定](https://huggingface.co/thinkingmachines/Inkling-2-Mini/blob/fcd43a4241eb71e9f56f5f4d4bb125438cc613d9/config.json) · [社群 Inkling 訓練與對照](https://huggingface.co/Siddartha10/Inkling-2-Mini-AngelSpec-DSpark/blob/f8c09ff9ab1e5fe0ab996aa4e1744b7dd424281a/README.md)

**Kolibri 提供的證據。** 作者從同一個草稿開始，以相同資料、各 1,621 個訓練步驟，比較有無 rank 256 的相鄰位置注入。每輪猜三個 token 時，軟體開發的平均接受數從 1.504 到 1.506，聊天從 1.112 到 1.113，德文維持 0.876。這組對照比整套 Kolibri 草稿的 tokens/s 更能估計這項改動的獨立貢獻。Inkling 的循環輸出頭本來就會讀取前一個候選 token，值得實測的是在草稿層中更早加入這份位置資訊，能否改善後續提案。[Kolibri 同預算對照](https://github.com/jschmied/qwen38-flash-next-gb10/blob/4259630bae9135ac863661aad088774e79552a11/notes/kolibri-drafter-plan.md#L776-L789) · [Kolibri 注入算式](https://github.com/jschmied/qwen38-flash-next-gb10/blob/4259630bae9135ac863661aad088774e79552a11/tools/kolibri/drafter/model_block.py#L129-L137)

**原生接點。** 已比對原廠 BF16 的 `mtp.safetensors` 及站台使用的 Q8_0 GGUF，兩者各有 54 個張量。四乘四的特徵融合權重逐值相符，循環頭的狀態投影與輸出投影各抽查前 32 KiB，原始位元組相同。固定版 b12649 按主模型的執行訪次讀取第 5、23、41 個索引的層輸入，索引 48 讀取最後正規化的輸出。三層草稿使用 2,304 維隱藏狀態、8 格區塊及 rank 256 的循環頭，第 0 格是已確認的錨點，最多提出 7 個 token。[站台版權重與轉檔布局](https://huggingface.co/unsloth/Inkling-2-Mini-GGUF/blob/45fd08764f2b0bf16b03a5483a80e5c7aaec8772/dspark/README.md) · [站台原生引擎固定來源](../llama-runtime/patches/unsloth-b12649/README.md)

原生修補沿用 `draft-dspark` 的取樣與驗證流程，把注入限定在 `graph_base::build_layers` 的草稿 token 路徑。每處用同一層更新前的狀態計算 `U × SiLU(A × RMSNorm(h[j−1]))`，再加到位置 `j`。每個區塊的第 0 格直接傳遞。Inkling 原有的區塊注意力是雙向的，訓練時也應讓草稿主幹的後七格維持遮罩，主模型只提供已確認前綴的特徵。提示的 KV 寫入、拒絕後的回復、循環輸出頭和主模型驗證都可沿用。本站的騰訊 DSpine 路徑要求因果草稿並計算候選轉移分數。[Inkling 的 KV 與草稿運算](../llama-runtime/patches/unsloth-b12649/dspark-graph.patch) · [本站 DSpine 載入條件](../llama-runtime/patches/dspine/native-dspine.patch)

**原型結果。** 兩處各含降維、升維投影及可訓練的正規化係數。若選 rank 64，共增加 594,432 個參數，全部用 BF16 約 1.13 MiB。升維投影從零開始即可保留原草稿運算。已用站台固定版 GGML 在本機 CPU 實跑兩處注入，採 F32 合成輸入、每區塊 8 格、兩個獨立區塊。rank 64 和 256 在零初始化時逐位元重現輸入，使用非零權重時與獨立純量計算的最大絕對誤差均約為 2.4 × 10⁻⁷。兩組錨點及區塊隔離均通過。這項 Smoke 驗證注入算子的數值與區塊邊界。下表列出完整模型的 AMD Vulkan 量測。[可重現的 C++ Smoke](../llama-runtime/patches/unsloth-b12649/research-spine/smoke.cpp)

從專案根目錄執行。下列 `src` 與 `work` 沿用站台引擎重建步驟的原始碼及暫存路徑。[取得固定版本的 GGML](../llama-runtime/patches/unsloth-b12649/README.md)

```bash
cmake -S llama-runtime/patches/unsloth-b12649/research-spine -B "$work/spine-smoke" \
  -DGGML_SOURCE_DIR="$src/ggml" -DCMAKE_BUILD_TYPE=Release \
  -DBUILD_SHARED_LIBS=OFF -DGGML_METAL=OFF -DGGML_OPENMP=OFF
cmake --build "$work/spine-smoke" --target inkling-spine-smoke --parallel
"$work/spine-smoke/inkling-spine-smoke"
```

#### Local_AMD1 的訓練與實測

2026-12-02 在同一支 Vulkan 引擎、同一個 Tanpopo 8080 入口比較三組草稿。教師是站台實際使用的 Inkling UD-Q4_K_XL，凍結的草稿主幹來自原版 Q8_0 GGUF。以 20 個自撰提示取得 1,280 個新 token，連同提示共 1,632 個位置。兩組 rank 64 投影各用相同種子、資料與 AdamW 訓練 120 步。每步取四個錨點，從教師 top-32 logits 的候選聯集蒸餾。草稿主幹的 54 個張量逐一比對相同。GGUF 另外增加兩層各三個張量，正規化使用 F32，兩個投影使用 F16。Python 僅供離線訓練與量測，服務使用原生 C++。[訓練及重建步驟](../llama-runtime/patches/unsloth-b12649/README.md#重建-inkling-跨層草稿實驗)

以下是自適應深度 2 至 7 的生成速率，單位為 tokens/s。每題每組輸出 96 個 token，量兩輪，按總 token 數除以總生成時間。六題皆未用於訓練。

| 任務 | 原版 DSpark | 讀自身位置 | 讀前一位置 | 原版 → 前一位置，接受／提出 |
| --- | ---: | ---: | ---: | --- |
| 繁中郵件流程 | 27.23 | 27.01 | 27.04 | 8/32 → 6/32 |
| 繁中索引說明 | 26.52 | 26.49 | 26.52 | 2/32 → 2/32 |
| 英文說明 | 27.92 | 27.68 | 27.34 | 40/100 → 26/72 |
| TypeScript 新寫 | 34.40 | 35.63 | 34.35 | 108/168 → 108/168 |
| JSON | 49.31 | 49.37 | 48.91 | 152/154 → 152/154 |
| TypeScript 改寫 | 48.05 | 48.03 | 48.12 | 152/152 → 152/152 |

另將三組都固定在深度 3，各跑一輪。繁中郵件的第一格接受率由原版的 52.9% 降至前一位置的 33.9%，英文由 63.8% 降至 55.8%。自適應模式下，六題中有四題原版與跨層版的貪婪輸出文字摘要相同，兩題繁中不同。各組均通過非零溫度生成 Smoke。這些短提示不足以推論整體品質或其他量化的速度。[逐題速度、位置接受率與輸出 SHA-256](validation/local-amd1-inkling-spine-2026-12-02.json)

跨層版固定深度 3 的長提示串流測試中，冷啟請求處理 4,910 個提示 token，首段文字用時 14.05 秒。第二次修改尾端問題後命中 4,650 個 KV token，實際處理 263 個，首段文字用時 1.06 秒。結構化聊天也傳回符合 schema 的 JSON。本輪驗證長度約 4.9K，1M 是服務回報的配置容量。

**站台目前設定。** 依使用者指定，Local_AMD1 的 8080 選用 **Inkling-2-Mini（AMD Vulkan，1M，DSpark 前一位置跨層）**。原版 **Inkling-2-Mini（AMD Vulkan，1M，自適應 DSpark）** 仍可用同一個 Q4 主模型與圖片投影器切換。本輪跨層版在繁中與英文的吞吐沒有改善。[站台驗證紀錄](validation/local-amd1-inkling-spine-2026-12-02.json)

## 建置與驗證

此版 llama-server 的來源版本為 `custom-d2bceda3de6d-openloader.3-qwen4mtp2-inkling2mini1-kvfix1`。可用 `./build-llama-server.sh` 建置。完整固定來源與本地相容層記錄見 [原生引擎修補記錄](../llama-server/SOURCE_PATCHES.md)。

驗證結果保存於 [Smoke 記錄](validation/inkling2-mini-smoke-2026-11-23.json)。只記錄實際執行的檢查；小型 Smoke 不代表完整模型品質、長 context、效能或分散推論驗收。

本次在 Apple M4 Pro、64 GiB、macOS 27.2.1 上完成：

- MLX 4-bit 與 8-bit 各核對四個分片的 SHA-256。兩者經本機 `mlx-server` 的聊天 API 回答算術題 `4`，辨識純紅圖片，並以 SSE 回答 `Paris`。
- IQ4_NL 主模型與 Q8_0 mmproj 的 SHA-256 核對，以及經 Tanpopo 啟動完整模型。
- 原生文字生成與思考分離、Tanpopo 簡易對話、SSE 串流。
- 256×256 純紅色圖片輸入，模型回答 `red`。
- 原生 API 回傳結構化 `get_temperature({"city":"Taipei"})` 工具呼叫；沒有實際執行工具。
- 金鑰與 IP 白名單組合驗證、缺少金鑰時拒絕存取。
- 五組 Llama／Qwen3.5／Qwen4-Exp／Inkling 小型架構檢查、Go 對應套件測試與前端語法／下載選單 Smoke。

驗證使用獨立服務。MLX 兩個版本均逐一核對四個權重分片的 SHA-256。安裝包不含模型權重，下載所需容量請見本頁各模型說明。
