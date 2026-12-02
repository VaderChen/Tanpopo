# DSpine 在 Tanpopo 的適用範圍與 Local_AMD1 驗證

2026-12-02 Local_AMD1 的 8080 已切換至 Inkling-2-Mini 的 DSpark 跨層草稿。[現役設定與實測](INKLING2-MINI.md#dspark-草稿的跨層傳遞)

本站另外保留已驗證的 Qwen3.8-27B 啟動設定，採用 Q4_K_M DSpine 草稿，每輪最多 6 個 token。該設定透過原生 C++／Vulkan 提供 OpenAI 相容 API，使用 Radeon 8060S、262,144-token 單槽、BF16 視覺投影器與 4 GiB 提示快取。[本輪逐次測量與草稿校驗值](validation/local-amd1-dspine-tuning-2026-12-02.json)

## 模型與引擎的條件

DSpine 在草稿網路的每一層，把前一個位置預測的特徵透過閘門傳給下一個位置。最後一層為相鄰位置的候選 token 計算轉移分數，主模型再一次驗證提出的 token。這項技術主要加速輸出階段。提示詞的 KV 快取則重用先前的輸入計算，兩者可在同一個服務使用。[原始論文](https://arxiv.org/abs/2609.36173) · [騰訊的模型與實作](https://github.com/Tencent/DSpine/tree/75cade7ab0307fc2daac8eda95337705226b217e)

截至 2026-12-02，騰訊列出兩個正式配對，分別是 Qwen3-8B 與 Qwen3.8-27B。Hugging Face 名稱或標籤含 DSpine 的公開儲存庫去重後共 32 個，其中包含量化檔與專用引擎封裝。本輪讀取五份代表性草稿的實際權重檔頭，並核對 Local_AMD1 的模型。[騰訊支援清單](https://github.com/Tencent/DSpine/tree/75cade7ab0307fc2daac8eda95337705226b217e#supported-models) · [五份草稿檔頭、主模型尺寸與站台查驗紀錄](validation/dspine-model-compatibility-2026-12-02.json)

| 主模型或引擎 | 查證結果 |
| --- | --- |
| **Qwen3.8-27B、Linux Vulkan** | 已在 Local_AMD1 完成端到端測試。站台使用 UD-Q4_K_M 主模型、BF16 視覺投影器，以及從騰訊同目標模型權重轉換的 DSpine 草稿。BF16、Q8_0、Q4_K_M 三種草稿均已在 8080 載入並產生獲主模型接受的 token。 |
| **Qwen3-8B** | **優先實機驗證。** 騰訊的 8B 專用草稿通過本專案固定轉檔器的 DSpine 設定檢查。Unsloth Q4_K_M 主模型的 GGUF 詞表、隱藏維度及輸出頭與草稿相符，上游已有 8B Vulkan 數值比對。Local_AMD1 尚未安裝這組模型，該站速度待測。[官方 8B 草稿](https://huggingface.co/tencent/Qwen3-8B-DSpine-b16/tree/3b1e69d0354f9281fd6d9e3ca0cbf39c8185db63) · [8B 主模型](https://huggingface.co/unsloth/Qwen3-8B-GGUF/blob/a6adef130ffb23ddaf1a62fec9dced968c9bc482/Qwen3-8B-Q4_K_M.gguf) · [上游後端驗證](https://github.com/ggml-org/llama.cpp/pull/31941) |
| **Qwen3.5-4B** | **優先移植。** 站台已有 Q4_K_M 主模型和 DFlash 草稿。社群發布了同一個 4B 模型的 DSpine 權重及參考實作。作者在 vLLM 的 924 個請求量到每輪平均推進 2.70 tokens，包含一個主模型 token。本站需接上 Speculators 格式並驗證計算圖，這項數據僅代表作者環境的接受長度。[4B 草稿、比較方法與結果](https://huggingface.co/shanjiaz/Qwen3.5-4B-DSpine-b16-matched6-10k-20261005/blob/1c6b41da8fe118c03da35bf8893357649707dfe4/README.md) |
| **Qwen3.5-9B、Gemma 4 12B IT／E4B IT** | 站台均有主模型，本次公開查核未找到這三個目標的專用 DSpine 草稿。9B 站上已有 DFlash 草稿，12B IT 也有公開的 DFlash 可作基準。若要採用 DSpine，需取得或以各自主模型訓練草稿。[9B DFlash](https://huggingface.co/z-lab/Qwen3.5-9B-DFlash) · [Gemma 12B IT DFlash](https://huggingface.co/z-lab/gemma4-12B-it-DFlash) |
| **Inkling-2-Mini** | 本次未找到可與站台 Q4／Q8 主模型配對的公開 DSpine 權重。站上已有實測過的 Q8_0 DSpark 草稿。若另行訓練 DSpine，應與現有 1M 自適應 DSpark 比較。[Inkling 草稿說明](https://huggingface.co/unsloth/Inkling-2-Mini-GGUF/blob/main/dspark/README.md) · [站台 DSpark 基準](INKLING2-MINI.md) |
| **Qwen3.8-Flash-Next** | 社群預覽版配對指定的 NVFP4 主模型，另需對四條 HC 隱藏狀態取平均、使用有效的 W8 輸出頭及候選詞表映射。作者根據離線接受率與服務元件測量，估計吞吐量只有原生 MTP 的 0.6–0.7 倍。這是成本估算，實際部署優先沿用原生 MTP。[預覽版評估](https://huggingface.co/ProCreations/Qwen3.8-Flash-Next-DSpine-preview/blob/ec111d333c0646ede8a4eacdf0d39efb14912a6e/README.md) · [推論所需資料](https://huggingface.co/ProCreations/Qwen3.8-Flash-Next-DSpine-preview/blob/ec111d333c0646ede8a4eacdf0d39efb14912a6e/inference.json) |
| **GLM-5.3-Flash** | 已有跨家族的 DSpine 研究權重，使用另一種設定與張量布局。發布者指出公開版本慢於 DFlash2，後續在結構化輸出取得較佳成績的權重尚未釋出。[GLM 草稿的發布狀態](https://huggingface.co/0xSero/GLM-5.3-Flash-DSpine/blob/b72356162dab7b4f7105dc1a4ba2dd5a88fd2d3d/README.md) |
| **Apple Silicon** | 本專案加上原生補丁後已編譯 Metal 版 llama-server 並查到 `draft-dspine` 選項，本站效能數據來自 Linux Vulkan。騰訊另有 Qwen3-8B 的 Python MLX 參考實作。Tanpopo 已在 Swift mlx-server 接入騰訊格式的 DSpine 草稿，包含逐層特徵寫回與候選重新評分。Apple Silicon 的實際生成、接受率與速度待測。[Swift MLX 啟用方式](#swift-mlx-實驗模式) · [官方 MLX 實作](https://github.com/Tencent/DSpine/tree/75cade7ab0307fc2daac8eda95337705226b217e/dspine_mlx) · [Swift 草稿載入條件](../mlx-server/Vendor/mlx-swift-lm/Libraries/MLXLLM/Models/DFlash.swift) |

### 從 Qwen3-8B 開始

建議配對 `Qwen3-8B-Q4_K_M.gguf` 與 `tencent/Qwen3-8B-DSpine-b16`。主模型檔為 5.03 GB，官方 BF16 草稿來源為 2.48 GB，離線轉檔另需輸出空間。兩者均使用 151,936 個詞表項目和 4,096 維隱藏狀態。草稿取主模型第 1、9、17、25、33 層（來源設定的零起算索引），候選寬度為 16。本站 27B 草稿則使用 248,320 個詞表項目和 5,120 維狀態。8B 主模型 GGUF 標示的原生視窗為 40,960 tokens。[8B 與 27B 的逐欄查驗](validation/dspine-model-compatibility-2026-12-02.json)

在相同 8B 主模型、視窗與提示下，先比較單主模型與 BF16 草稿，再測草稿量化及每輪長度。分開記錄首次回應延遲、解碼 tokens/s、整個請求耗時、草稿接受／提出數與輸出差異。沿用程式碼、繁中、規律 JSON 與保留題，另測聊天串流及前綴重用，便能與本站 27B 的測量方法對照。[本站量測方法](validation/local-amd1-dspine-tuning-2026-12-02.json) · [騰訊調校指南](https://github.com/Tencent/DSpine/blob/75cade7ab0307fc2daac8eda95337705226b217e/docs/sps_tuning.md)

### Qwen3.5-4B 需要移植的部分

站台 4B 主模型的整檔 SHA-256 與 Unsloth 發布檔相同。其詞表為 248,320、隱藏維度為 2,560、主幹有 32 層。社群草稿的特徵投影為 `[2560, 12800]`，對應五組目標特徵。作者以 Qwen 主模型提交 `851bf6e8` 訓練。站台主模型校驗值只能確認已安裝的 GGUF 版本。[查驗紀錄](validation/dspine-model-compatibility-2026-12-02.json) · [作者固定的目標設定](https://huggingface.co/Qwen/Qwen3.5-4B/blob/851bf6e806efd8d0a36b00ddf55e13ccb7b8cd0a/config.json)

1. **轉檔。** 4B 草稿在 `transformer_layer_config` 內保存解碼層參數，在 `aux_hidden_state_layer_ids` 指定 19、23、27、29、31 層。它的 73 個來源張量包含 `transfer_codebook`、`injection.readouts.*` 與 `injection.writes.*`。現有轉檔器以 `dflash_config.selected_prefix_code_bridge` 啟用騰訊格式的 DSpine，需新增對這種 Speculators 格式的辨識及權重映射。[4B 原始設定](https://huggingface.co/shanjiaz/Qwen3.5-4B-DSpine-b16-matched6-10k-20261005/blob/1c6b41da8fe118c03da35bf8893357649707dfe4/config.json) · [固定版轉檔器](https://github.com/ggml-org/llama.cpp/blob/d5509d410c7aca0d83995349f0dfbd1b982dfa2d/conversion/qwen.py)
2. **數值比對。** 4B 作者的測試用 `sqrt(mean(h²) + eps)` 縮放寫回量，現有原生圖在這一步用 `sqrt(mean(h²))`。兩者都使用已知的區塊首 token 作為錨點。移植時應用相同的目標隱藏狀態，逐層對照寫回值、候選 token 及候選轉移分數，也要核對來源層索引與原生擷取點。之後再用站台的 4B DFlash 和單主模型比較接受率、速度與輸出品質。[作者的算式與測試](https://huggingface.co/shanjiaz/Qwen3.5-4B-DSpine-b16-matched6-10k-20261005/blob/1c6b41da8fe118c03da35bf8893357649707dfe4/provenance/evaluation/broad/vllm.patch) · [Tanpopo 的原生計算圖](../llama-runtime/patches/dspine/native-dspine.patch)

另有 LookAtMyQuant 針對其 1.23 GB 版 Qwen3.5-4B 訓練的草稿。該版本提供 `weights.bin`，實測使用自己的 Apple Silicon 執行引擎。本站使用 Unsloth GGUF，兩者需要各自驗證。[LookAtMyQuant 的配對模型與推論方式](https://huggingface.co/shinmegamiboson/Qwen3.5-4B-LookAtMyQuant-1.2GB-drafter/blob/586054e8ab47724843390ab30a10d486ddc44100/README.md)

### 套用到其他模型

通用的部分是草稿推論與主模型驗證流程。每份草稿仍依賴訓練對象的 token ID、詞嵌入、輸出頭與取樣層。對同一基底的不同量化或微調版本，可以先核對上述條件，再量測接受率與端到端延遲。較大幅的權重變動可能需要重新調校草稿，例如 Ternary Bonsai 已針對自身權重微調 DSpine，發布的是 NInfer 封裝。[Bonsai 草稿](https://huggingface.co/Developers13/Ternary-Bonsai-2.5-27B-DSpine-NInfer-v3)

對目前沒有專用草稿的模型，可先固定目標 checkpoint 與 tokenizer，以代表性提示收集目標輸出、選定層和最後隱藏狀態，再用 SpecForge 訓練 DSpine，將服務所需的權重與計算規則轉入原生引擎。驗收時保留獨立任務，並與該模型現有的 DFlash、DSpark、MTP 或單主模型比較。若只需要在多種模型上加速重複的程式碼或 JSON，本專案 llama-server 另有免訓練的 `ngram-mod` 可做基準。[SpecForge 訓練範例](https://github.com/sgl-project/SpecForge/blob/e5afaa901627c9460a1f98028df431e0c73b18cf/examples/configs/online/disaggregated/external/qwen3-8b-dspine.yaml) · [原生推測模式](../llama-server/common/speculative.cpp)

### 非 Qwen 主模型的公開結果

Olala 和 GLM 都有針對自己主模型訓練的 DSpine 草稿。辨認模型家族時要看負責驗證 token 的主模型。例如 Télégraphe 的草稿採用五層 Qwen3 式解碼器，但驗證端 Opinel 源自 OVH 的 Olala，混合 Mamba-3、注意力與 MoE。下表的速度均為發布者在 NVIDIA 硬體測得。[Olala 原始架構](https://huggingface.co/OVHaiLLM/Olala-v1.0-mini-7A1B) · [固定版本、草稿張量與量測條件](validation/dspine-model-compatibility-2026-12-02.json)

| 主模型與草稿 | 作者實測的輸出速度 | Tanpopo 原生引擎的導入條件 |
| --- | --- | --- |
| **Olala Opinel N°8／N°4 + Télégraphe** | N°8 在一張 RTX 5090、約 1K 輸入、單路貪婪解碼由 481 升至 728 tokens/s（1.51 倍）。改用抽樣為 458 → 586（1.28 倍）。 | 作者使用自訂 vLLM。本站 llama-server 尚無 Olala 主模型架構。移植還需對應草稿取用的五層與輸出頭，並驗證 Mamba 狀態在拒絕草稿後可回復。[草稿與實測](https://huggingface.co/maurienne-ai/Olala-v1.0-mini-7A1B-Telegraphe/blob/25003c080aa6f0f520368aa68f8d203d5519e255/README.md) · [本站架構表](../llama-server/src/llama-arch.cpp) |
| **GLM-5.3-Flash + 社群 DSpine** | 兩台 DGX Spark、單路散文，單主模型 34.1、公開 DSpine 38.7、DFlash2 59.5 tokens/s。作者後續在結構化輸出超過 DFlash2 的權重尚未公開。 | 本站已有 `glm5-next` 主模型架構。草稿使用 `transfer_codes`，需轉換權重，並比對主模型第 5、14、24、33、42 層的特徵是否與訓練時相同。[研究權重與對照](https://huggingface.co/0xSero/GLM-5.3-Flash-DSpine/blob/b72356162dab7b4f7105dc1a4ba2dd5a88fd2d3d/README.md) · [本站 GLM 計算圖](../llama-server/src/models/glm5-next.cpp) |
| **Kolibri-1 + 混合草稿** | 作者結合 DSpine 的跨層傳遞與 DSpark 式的前一個 token 預測頭。在一台 DGX Spark 上，軟體開發任務的單路貪婪解碼從僅複製上下文的 46.6 升至 65.0 tokens/s。這是整套混合策略的成績。 | 已有 `kolibri1` 主模型架構。發布版使用 TensorFold 分支及 60,614 個候選 token，本站 DSpine 載入器目前要求完整目標詞表，需另外實作這個草稿的計算圖。[草稿架構與基準](https://huggingface.co/josch15366/Kolibri-1-block-drafter/blob/4d6cf7bed67c3925cc19ca79c85db92044ec5640/README.md) · [原生載入條件](../llama-runtime/patches/dspine/native-dspine.patch) |

**Local_AMD1 的選擇。** 截至 2026-12-02，這次公開查核尚未找到與站上 Gemma 4 12B IT、E4B IT 或 Inkling-2-Mini 配對的 DSpine。若要自行訓練，建議先選 Gemma 4 12B IT。站上已有主模型，原生計算圖可取出指定層輸入，也有公開 DFlash 與 Google MTP 草稿可在相同提示、量化與取樣條件下比較。E4B IT 也有自己的 Google MTP 草稿。[Gemma 原生計算圖](../llama-server/src/models/gemma4.cpp) · [12B DFlash](https://huggingface.co/z-lab/gemma4-12B-it-DFlash) · [Google 12B MTP](https://huggingface.co/google/gemma-4-12B-it-assistant) · [Google E4B MTP](https://huggingface.co/google/gemma-4-E4B-it-assistant)

Inkling 已有本站實測的 DSpark。以 Kolibri 的方式加入相鄰位置注入時，可以沿用 Inkling 既有的四處主模型特徵與循環頭。Kolibri 作者在相同預算下測得的注入增益接近零，Local_AMD1 已完成原版、讀自身位置與讀前一位置三組對照。前一位置版已可由 Tanpopo 載入，這輪繁中與英文未見生成加速。其他家族也可用已發行的專用機制作基準，例如 Llama 3.1 8B Instruct 的 EAGLE-3，以及 DeepSeek-V3 隨主模型發布的 MTP。[Inkling 的移植設計、原生 Smoke 與站台對照方法](INKLING2-MINI.md#dspark-草稿的跨層傳遞) · [Llama 3.1 EAGLE-3](https://huggingface.co/nebius/EAGLE3-Llama-3.1-8B-Instruct) · [DeepSeek-V3 權重說明](https://github.com/deepseek-ai/DeepSeek-V3/blob/main/README_WEIGHTS.md)

## 現役設定與 BF16 草稿的比較

在同一個受管入口依序比較 20 組草稿設定。先用 TypeScript、JSON 和繁中三題篩選，將前三名各重測三輪，再固定草稿。SQL 與英文兩題留到最後驗證。兩種設定依 BF16、候選、BF16、候選的順序在同一台機器測量，每題各有 6 筆，表列固定輸出 96 tokens 的解碼速度中位數。騰訊的調校指南也建議用與部署相同的硬體、服務設定及獨立題目驗證。[騰訊調校指南](https://github.com/Tencent/DSpine/blob/75cade7ab0307fc2daac8eda95337705226b217e/docs/sps_tuning.md)

| 工作 | 原 BF16、上限 7（tokens/s） | Q4_K_M、上限 6（tokens/s） | 速度變化 |
| --- | ---: | ---: | ---: |
| TypeScript 函式 | 24.82 | 28.52 | +14.9% |
| 規律 JSON | 45.91 | 48.56 | +5.8% |
| 繁中說明 | 24.79 | 27.79 | +12.1% |
| SQL 查詢（保留題） | 42.66 | 43.80 | +2.7% |
| 英文說明（保留題） | 16.02 | 17.36 | +8.4% |

五類工作各輸出等量 token 時，解碼總耗時縮短 8.6%，包含短提示處理與網路往返的總耗時縮短 7.5%。配對的 30 組中有 30 組輸出文字的 SHA-256 相同。這些速度來自 temperature 0、單一請求的短輸出。[本輪逐次測量與草稿校驗值](validation/local-amd1-dspine-tuning-2026-12-02.json)

另外使用 OpenAI 相容的聊天 SSE，比較 temperature 0.7、六個配對種子各自輸出 96 tokens。由本機量到首段可見文字的中位數從 522 毫秒變為 501.5 毫秒。解碼速度從 15.35 變為 18.02 tokens/s，整個請求的中位數從 6.70 秒變為 5.78 秒。六組中三組輸出逐位元組相同。[本輪逐次測量與草稿校驗值](validation/local-amd1-dspine-tuning-2026-12-02.json)

草稿檔由 4.06 GB 縮為 1.62 GB。只量化 36 個注意力、前饋與特徵投影矩陣，其餘 37 個張量的原始位元組相同。兩種候選均核對過所有張量維度、tokenizer 與 DSpine 設定。每輪上限測過 3、4、5、6、7、11、15 個 token，另測過 0.35、0.50、0.55、0.65 的信心門檻。本站最終使用上限 6、門檻 0。原 BF16 草稿保存在站台。[本輪逐次測量與草稿校驗值](validation/local-amd1-dspine-tuning-2026-12-02.json)

使用現役設定的聊天 API 答對算術、依 JSON Schema 回傳指定欄位、將純紅圖片辨識為 red，並完成 temperature 0.7 的 SSE 串流。兩次共用前綴的請求均取回 PLUM73，第二次重用 2,650／2,917 個輸入 tokens，提示處理從 9.59 秒降為 1.16 秒。長文測試從 13,464 個輸入 tokens 中取回文件前段的 ORCHID862。262,144 為站台配置容量，本輪最長實測輸入為 13,464 tokens。[本輪逐次測量與草稿校驗值](validation/local-amd1-dspine-tuning-2026-12-02.json)

## 單主模型與 BF16 草稿的首輪比較

基準與 BF16 草稿依序使用同一個 Tanpopo 引擎、主模型、連接埠及 262,144-token 單槽設定。各自暖機後，三種短提示交錯執行三輪，每次固定生成 96 tokens。下表是引擎回報的解碼速度中位數。首輪最長實際輸入為 KV 測試的 2,917 tokens。[逐次速度、提示與輸出摘要](validation/local-amd1-dspine-2026-12-02.json)

| 工作 | 單主模型（tokens/s） | DSpine（tokens/s） | 加速倍率 | 三輪接受／提出的草稿 tokens |
| --- | ---: | ---: | ---: | ---: |
| TypeScript 函式 | 12.82 | 24.71 | 1.93× | 208／527 |
| 規律 JSON | 12.81 | 45.69 | 3.57× | 243／276 |
| 繁體中文說明 | 12.82 | 24.69 | 1.93× | 207／534 |

九組配對中，八組輸出文字逐位元組一致，一組繁中輸出的文字不同。文字算術回答 `4`，圖片測試辨識純紅 PNG 為 `red`。共用前綴的兩個請求均答對同一查詢碼。第二次的 2,917 個輸入 tokens 重用了 2,650 個，提示處理由 9.58 秒降至 1.15 秒。站台使用 4 GiB 提示快取。[實測資料](validation/local-amd1-dspine-2026-12-02.json)

## 重建與切換

1. 原生引擎以 Tanpopo 提交 `01f0c34` 為底，採用上游 PR #31941 固定提交 `d5509d4` 的 13 個 C++ 檔案變更。該 PR 於查核日仍在審查。從專案根目錄、乾淨的基底執行下列指令，可建置另外指定輸出路徑的原生引擎。Linux 建置需備妥 Vulkan 開發套件。[上游 PR 與後端驗證](https://github.com/ggml-org/llama.cpp/pull/31941) · [固定原生補丁](../llama-runtime/patches/dspine/native-dspine.patch)

   ```sh
   git apply --check --directory=llama-server llama-runtime/patches/dspine/native-dspine.patch
   git apply --directory=llama-server llama-runtime/patches/dspine/native-dspine.patch
   ./build-llama-server.sh --source llama-server --output ./dspine-runtime --version dspine-d5509d4
   ```

2. 草稿來源是騰訊的 `Qwen3.8-27B-DSpine-b16`。站台查驗 safetensors 的 SHA-256 後，在暫存建置環境使用同一上游版本的轉檔工具，搭配 Qwen3.8-27B 的 tokenizer 與設定輸出 BF16 GGUF。對該工具的 `conversion/__init__.py` 及 `conversion/qwen.py` 套用登錄補丁，讓載入器能將官方的 `DSpineDraftModel` 交給已實作的轉檔類別。原始模型設定保留原樣。Python 僅用於離線轉檔。已檢查兩個社群 GGUF 的標頭，其欄位布局與此引擎不同。[官方草稿](https://huggingface.co/tencent/Qwen3.8-27B-DSpine-b16/tree/260a6c23070ca873ff1a5f33b7119ac3f6a245ee) · [轉檔登錄補丁](../llama-runtime/patches/dspine/convert-register.patch)

   在上述固定提交的 llama.cpp 轉檔工具目錄中執行，下列變數分別指向本專案、草稿目錄與目標模型的 tokenizer 目錄。

   ```sh
   patch -p1 < "$TANPOPO/llama-runtime/patches/dspine/convert-register.patch"
   python convert_hf_to_gguf.py "$DRAFT" --target-model-dir "$TARGET" \
     --outtype bf16 --outfile Qwen3.8-27B-DSpine-b16-BF16.gguf
   ```

3. BF16 GGUF 有 73 個張量，包含 `dflash.dspine.head_topk=16`、`dflash.dspine.eps`、causal attention 及每層的讀寫權重。官方訓練區塊為 16。要重建本站的量化草稿，在專案根目錄執行下列指令。`DRAFT_BF16` 指向上一步產出的 BF16 GGUF，`QUANTIZER` 指向支援 `--tensor-type-file` 的原生 `llama-quantize`。記錄中保存了本站量化工具的 SHA-256、各草稿摘要及實際使用的逐張量規則。

   ```sh
   record=docs/validation/local-amd1-dspine-tuning-2026-12-02.json
   kind=$(jq -er '.selected_config.precision' "$record")
   dst="Qwen3.8-27B-DSpine-b16-$kind.gguf"
   jq -r '.quantization.preserve_rules[]' "$record" > keep.types
   "$QUANTIZER" --tensor-type-file keep.types "$DRAFT_BF16" "$dst" "$kind" 5
   sum=$(jq -er --arg kind "$kind" '.quantization[$kind].sha256' "$record")
   printf '%s  %s\n' "$sum" "$dst" | sha256sum -c -
   ```

4. 在 Tanpopo 選用 **Qwen3.8-27B（AMD Vulkan，DSpine，256K）**，系統會從站台的 8080 啟動。啟動器核對草稿摘要並傳入 `--spec-type draft-dspine`、`-md` 與設定的草稿長度。若要重現 BF16 基準，將站台設定中的 `draft`、`draft_sha256` 換回記錄所列的 BF16 檔案與摘要，設 `draft_n_max=7`、`draft_p_min=0`，再經由 Tanpopo 重新啟動。要回到 Inkling 時選回原模型、圖片投影器與 **Inkling-2-Mini（AMD Vulkan，1M，自適應 DSpark）**。[站台設定格式](../scripts/inkling-runtime/README.md)

## Swift MLX 實驗模式

從 [Tanpopo 1.26.1202 build 1103](https://github.com/VaderChen/Tanpopo/releases/tag/v1.26.1202-build-1103) 的 Apple Silicon DMG 安裝程式，內含本版 mlx-server。執行狀態頁選擇 **mlx-server**、主模型及 **MLX DSpark（實驗，Greedy）** 或 **MLX DSpine（實驗，Greedy）**，關閉 KV Cache 量化，再開啟推測解碼開關。主模型和草稿各放在 MLX 模型根目錄下的獨立目錄。草稿沿用 `--dflash-draft` 入口，由設定與權重辨識實際方法。

| 方法 | 主模型目錄 | 草稿目錄 |
| --- | --- | --- |
| DSpark | Inkling-2-Mini 的 MLX 4-bit 或 8-bit safetensors 與 tokenizer | 同一版原廠的 `config.json` 與 `mtp.safetensors`。草稿使用四個目標訪次，並依已選 token 更新循環輸出頭。[原廠檔案](https://huggingface.co/thinkingmachines/Inkling-2-Mini/tree/fcd43a4241eb71e9f56f5f4d4bb125438cc613d9) |
| DSpine | Qwen3-8B 或 Qwen3.8-27B 的對應 MLX 文字模型與 tokenizer | 騰訊同一基底模型的 `config.json` 與原版 BF16 草稿 safetensors。每層傳遞前一格的特徵，最後以已選 token 重新計算候選分數。[8B 草稿](https://huggingface.co/tencent/Qwen3-8B-DSpine-b16/tree/3b1e69d0354f9281fd6d9e3ca0cbf39c8185db63) · [27B 草稿](https://huggingface.co/tencent/Qwen3.8-27B-DSpine-b16/tree/260a6c23070ca873ff1a5f33b7119ac3f6a245ee) |

以下兩條命令各啟動一組服務，路徑請換成實際目錄。

```sh
mlx-server --model /models/Inkling-2-Mini-4bit --model-type vision \
  --dflash-draft /models/Inkling-2-Mini-DSpark --dflash-block-size 5

mlx-server --model /models/Qwen3-8B-4bit --model-type text \
  --dflash-draft /models/Qwen3-8B-DSpine-b16 --dflash-block-size 5
```

區塊長度包含一個錨點，設為 5 時每輪至多提出 4 個 token。Inkling 文字請求使用 DSpark，帶圖片的請求走原有視覺生成。啟動日誌的 `variant=dspark` 或 `variant=dspine` 可辨識載入的草稿，文字生成結束後可查 `dflash_proposed`、`dflash_accepted`。實機驗收時，在相同主模型與提示下比較開關草稿的貪婪輸出，再測非零溫度、跨過滑動視窗的長提示及部分拒絕後的連續生成。上述 Swift 路徑尚待實機驗證，前文的 Radeon 數據僅適用於 GGUF 引擎。
