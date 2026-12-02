# b12649 的 DSpark 自適應草稿與 Vulkan 推論

伺服器以主模型最近實際接受的草稿數量，決定下一輪驗證多少個 token。每個 slot 獨立記錄，新請求從 2 開始。啟動時指定上限，可在同一套引擎比較深度 3 與 7。主模型負責驗證草稿，KV 狀態沿用原有的回滾與重播流程。

## 來源與精度

| 項目 | 驗證版本 |
| --- | --- |
| Unsloth 引擎 | 發行標籤 `b12649-mix-c7059d6` 指向 `a5aa5bacbc2bda2478ee2985d42f36211ffc7da9`。發行包的 `cmake/build-info.cmake` 記載 build 12649、commit `189f431bf`。 |
| WebUI | 官方 `ggml-org/llama-ui` 的 `b12649` 預建資源，共 291 項。 |
| 測試主模型 | `Inkling-2-Mini-UD-Q4_K_XL.gguf`，K/V 快取皆為 F16。多模態設定使用 `mmproj-BF16.gguf`。 |
| 草稿模型 | 同一模型倉庫 revision `45fd08764f2b0bf16b03a5483a80e5c7aaec8772` 的 `dspark-Inkling-2-Mini-Q8_0.gguf`，SHA-256 為 `2ec78510da837e8fc3be54a14757a0c5fbd2d8d9e85a0d92853fafdf674f3773`。 |

[Unsloth 官方發行包](https://github.com/unslothai/llama.cpp/releases/tag/b12649-mix-c7059d6) · [模型與草稿的固定版本](https://huggingface.co/unsloth/Inkling-2-Mini-GGUF/tree/45fd08764f2b0bf16b03a5483a80e5c7aaec8772)

## 重建與 Smoke

以 Tanpopo 原始碼根目錄為工作目錄，在 Linux x86_64 執行。原生建置需要 C++17 編譯器、CMake、Vulkan 開發套件及 `glslc`。下列指令使用新的暫存目錄。`tanpopo-runtime-base.patch` 套入 Tanpopo ACL、零長度張量批次傳輸及跨配置區塊 view 的修正。`dspark-adaptive.patch` 包含草稿策略、server 接線及獨立測試。

```bash
set -eu
repo=$PWD
patches=$repo/llama-runtime/patches/unsloth-b12649
work=$(mktemp -d)
src=$work/source
mkdir "$src"

curl -fL --retry 3 \
  https://github.com/unslothai/llama.cpp/releases/download/b12649-mix-c7059d6/llama.cpp-source-b12649-mix-c7059d6.tar.gz \
  -o "$work/source.tar.gz"
echo "26ff4fc470df2aa935a8e66b0584c0d32a843c0f6f6fad6860bc9cc6ca9ca857  $work/source.tar.gz" | sha256sum -c -
tar -xzf "$work/source.tar.gz" --strip-components=1 -C "$src"
patch --fuzz=0 --batch -d "$src" -p1 < "$patches/tanpopo-runtime-base.patch"
acl_dir="$repo/llama-server/tools/server"
if [[ -d "$repo/llama-server/source/tools/server" ]]; then acl_dir="$repo/llama-server/source/tools/server"; fi
cp "$acl_dir"/openloader-access-control.{cpp,h} "$src/tools/server/"
patch --fuzz=0 --batch -d "$src" -p1 < "$patches/dspark-adaptive.patch"

# 依序加入低接受率回退、草稿圖與可調深度。
# 如需重建第二輪深度 3 的站台版本，套用 gate 後即可編譯。
patch --fuzz=0 --batch -d "$src" -p1 < "$patches/dspark-gate.patch"
patch --fuzz=0 --batch -d "$src" -p1 < "$patches/dspark-graph.patch"
patch --fuzz=0 --batch -d "$src" -p1 < "$patches/dspark-depth.patch"
c++ -std=c++17 -Wall -Wextra -pedantic -I"$src" \
  "$src/tests/test-server-dspark-budget.cpp" -o "$work/dspark-smoke"
"$work/dspark-smoke"

# Linux 上可用 GLSLC 指定編譯器。未設定時使用 PATH 上的 glslc。
HF_UI_VERSION=b12649 cmake -S "$src" -B "$work/build" \
  -DVulkan_GLSLC_EXECUTABLE="${GLSLC:-$(command -v glslc)}" \
  "-DCMAKE_C_FLAGS=-ffile-prefix-map=$work=/usr/src/tanpopo" \
  "-DCMAKE_CXX_FLAGS=-ffile-prefix-map=$work=/usr/src/tanpopo" \
  -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DGGML_VULKAN=ON \
  -DGGML_NATIVE=ON -DGGML_BACKEND_DL=OFF -DLLAMA_BUILD_SERVER=ON \
  -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF -DLLAMA_BUILD_TOOLS=ON \
  -DLLAMA_BUILD_UI=OFF -DLLAMA_USE_PREBUILT_UI=ON -DLLAMA_UI_GZIP=ON \
  -DLLAMA_OPENSSL=OFF -DLLAMA_CONNECT=OFF
HF_UI_VERSION=b12649 cmake --build "$work/build" --target llama-server --parallel 4
echo "f98a8b5391e1f106e68d86d79ea6aba031c08b05435d7d2ca2cc7c61b03ab5da  $work/build/ui/apps/chat/dist.tar.gz" | sha256sum -c -
server=$work/build/bin/llama-server
"$server" --version
"$server" --help > "$work/help.txt"
grep -F -- '--openloader-access-control' "$work/help.txt"
```

### Radeon 8060S 的整數點積建置對照

在 Ubuntu 24.04 x86_64 可先執行下列命令，再於同一個 shell 執行上方重建步驟。這會把固定版本的 LunarG 編譯器展開到暫存目錄。CMake 配置輸出應含 `GL_EXT_integer_dot_product supported by glslc`。站台系統內建的 shaderc 2023.8 在這項編譯檢查會回報不支援。可用 `vulkaninfo` 核對實機的 `shaderIntegerDotProduct` 及 `integerDotProduct4x8BitPackedSignedAccelerated`。

```bash
tooling=$(mktemp -d)
curl -fL --retry 3 \
  'https://packages.lunarg.com/vulkan/pool/main/s/shaderc/shaderc_2025.2~rc1-1lunarg24.04-1_amd64.deb' \
  -o "$tooling/shaderc.deb"
echo "4c7a4cedbf497a24bbe3d4800ec6a794ff9c4c575e60346141e390198152e074  $tooling/shaderc.deb" | sha256sum -c -
dpkg-deb -x "$tooling/shaderc.deb" "$tooling/sdk"
export GLSLC="$tooling/sdk/usr/bin/glslc"
"${GLSLC}" --version
```

編譯器只在建置時使用，產出的 shader 會嵌入執行檔。支援對應指令的 GPU 可使用打包整數點積。量化矩陣的數值路徑可能改變生成的 token，部署前應同時比較吞吐量與模型回答。[Khronos 整數點積設計](https://docs.vulkan.org/features/latest/features/proposals/VK_KHR_shader_integer_dot_product.html) · [LunarG 官方套件庫](https://packages.lunarg.com/)

## 啟用與觀察

設 `TANPOPO_DSPARK_ADAPTIVE=1`，選用單一 `draft-dspark`、`--spec-draft-n-max` 介於 3 至 7、`--spec-draft-n-min` 不高於 2，並以主模型實際驗證。上限同時受草稿模型支援的深度約束。先將 `MODEL` 與 `DRAFT` 設為上述主模型和草稿 GGUF 的路徑。使用圖片時可沿用原有的 `--mmproj`。此 Inkling 草稿沒有信心分數輸出，`--spec-draft-p-min` 必須為 0。

```bash
TANPOPO_DSPARK_ADAPTIVE=1 "$server" --model "$MODEL" --model-draft "$DRAFT" \
  --spec-type draft-dspark --spec-draft-n-max 7 --spec-draft-p-min 0
```

- 最近 6 輪各提議 2 個 token，合計接受至少 11/12 時升到 3。從深度 3 起，最近 4 輪合計最多拒絕 1 個時，深度可增加 2，直到設定上限。接受率降至三分之二以下（含）時退一階。每次升降均重新累計。
- 套用 `dspark-gate.patch` 後，深度 2 最近 8 次完整提議的 16 個 token 合計只接受 4 個以下時，該請求轉為普通解碼。日誌會出現 `DSpark adaptive depth 2 -> 0`。已排程的回滾與重播照常完成，草稿狀態繼續跟隨主模型，讓後續請求可以回訪既有 KV。每個新請求重新從深度 2 觀察。
- 程式只採計原始提議第一次經主模型驗證的草稿 token。額外的主模型 token、replay 與受剩餘預算截短的提議均排除。策略 Smoke 涵蓋升降門檻、窗口滾動、不完整提議、slot 隔離與請求重設。
- 啟動時查看 `DSpark adaptive on`，升降時查看 `DSpark adaptive depth`。請求結束時另列各深度的有效輪數與實收 token 數。
- 做 A/B 時，以同一套執行檔及模型關閉環境開關，分別固定 `--spec-draft-n-max 2` 與 `3` 作為對照。固定提示、採樣參數、輸出上限和快取條件，記錄一般文字及程式碼的逐 token 輸出與實測生成速率。`temperature=0` 可用於檢查固定案例的 token 一致性。

## 重建 Inkling 跨層草稿實驗

沿用上方已套用 `dspark-depth.patch` 的原始碼與 Vulkan 工具鏈，在建置引擎前再套用一次 `dspark-spine.patch`。未含 `dflash.spine.rank` 的原版 DSpark 仍可用同一支執行檔載入。實驗草稿以 `dflash.spine.source_offset` 選擇讀自身或前一位置，載入時會檢查每處的正規化與投影張量形狀。站台啟動器另外固定主模型路徑並校驗草稿檔摘要。[原生修補](dspark-spine.patch) · [站台實測](../../../docs/INKLING2-MINI.md#dspark-草稿的跨層傳遞)

```bash
patch --fuzz=0 --batch -d "$src" -p1 < "$patches/dspark-spine.patch"
HF_UI_VERSION=b12649 cmake --build "$work/build" --target llama-server --parallel 4

study=$patches/research-spine
cmake -S "$study" -B "$work/teacher" -DLLAMA_SOURCE_DIR="$src" \
  -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DGGML_VULKAN=ON \
  -DVulkan_GLSLC_EXECUTABLE="${GLSLC:-$(command -v glslc)}" \
  -DLLAMA_BUILD_COMMON=OFF -DLLAMA_BUILD_SERVER=OFF
cmake --build "$work/teacher" --target inkling-teacher --parallel 4
"$work/teacher/inkling-teacher" "$MODEL" "$study/pilot-prompts.txt" "$work/traces" 64
```

`MODEL` 與 `DRAFT` 應分別指向驗證紀錄所列的 Q4 主模型及原版 Q8_0 草稿。教師工具為每個提示存入 token、四處主模型特徵及 top-32 logits。下列離線訓練使用 Python 3.11 以上與 CPU 版 PyTorch；Tanpopo 服務直接載入訓練輸出的 GGUF。資料與權重輸出均使用全新目錄。

```bash
python3 -m venv "$work/env"
"$work/env/bin/pip" install torch==2.8.0 --index-url https://download.pytorch.org/whl/cpu
"$work/env/bin/pip" install gguf==0.19.0 numpy
"$work/env/bin/python" "$study/train.py" "$MODEL" "$DRAFT" "$work/traces" "$work/weights"
```

以相同的 `draft-dspark` 啟動參數輪流選用原草稿、`self.gguf` 和 `adjacent.gguf`。下列量測工具透過本機 8080 呼叫已啟動的實例。固定深度對照停用 `TANPOPO_DSPARK_ADAPTIVE` 並設 `--spec-draft-n-max 3`。正式設定對照使用自適應深度 2 至 7。兩者皆設 `--spec-draft-p-min 0`。開啟 `--verbosity 4` 可從 `acc per pos` 讀出每個位置獲接受的輪數占比。

```bash
python3 "$study/bench.py"
python3 "$study/bench.py" --check-cache
```

## 草稿特徵與 GPU 傳輸

`dspark-graph.patch` 讓融合式 Inkling 草稿的三層注意力與循環輸入共用一次特徵排列，並將同一輸出矩陣的兩個投影放入同一次矩陣乘法。兩個投影各自使用 FP32 累加，再依原順序相加。

在建立草稿 KV 時，引擎仍處理整批提示。草稿只會存取區塊尾端的投影特徵，因此可略過更早位置的主機讀回，並保留每列原本的輸出索引。以此 checkpoint 的連續 256 列、寬度 2,304、草稿區塊 8 為例，該張量從最多讀回 2.25 MiB 降為 81 KiB。其他使用完整特徵的草稿保留全量讀回。實際端到端效能以站台量測為準。

DSpark 論文使用預測信心和硬體吞吐選擇驗證長度。此 checkpoint 提供實際接受結果，本站用每個請求的近期接受率調整深度。GPU 傳輸優化參考 AMD 對資料搬移與同步的建議。[DSpark 論文](https://arxiv.org/abs/2607.05147) · [AMD RDNA 效能指南](https://gpuopen.com/learn/rdna-performance-guide/)
