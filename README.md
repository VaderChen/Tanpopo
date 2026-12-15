# Tanpopo

[English](README.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md)

[Latest Release](https://github.com/VaderChen/Tanpopo/releases/latest)

**One API for images and text**

Use the Images tab to run Z-Image Turbo or Qwen-Image 2.1 Turbo. Both share the text API port. After generating an image, Tanpopo waits for a text generation request before reloading the text model. On AMD Linux systems, you can enable ROCm separately for text and images.

Model selection prioritizes an explicit site profile, then valid calibration results and presets. This release improves disk paging for Qwen4 and Inkling on Apple Silicon.

[Image setup and API](docs/IMAGE-GENERATION.md) · [Model profiles and disk paging](docs/STRATA.md)

**Qwen4-35B-A3B and embedded MTP**

Fixed saving and restoring MTP profiles for targets with embedded prediction layers. Linux Vulkan can run Qwen4-35B-A3B UD-Q4_K_M with both GGUF shards and the F16 vision projector. [Setup and measurements](docs/QWEN4-AMD.md)

**Apple Silicon gains experimental speculative decoding in Swift MLX.** Pair Inkling-2-Mini with its DSpark draft, or Qwen3-8B and Qwen3.8-27B with their respective Tencent DSpine drafts. The release also includes the Radeon 8060S Vulkan engine and Inkling cross-layer draft delta. [MLX setup](docs/DSPINE.md#swift-mlx-實驗模式) · [Linux measurements](docs/INKLING2-MINI.md#dspark-草稿的跨層傳遞)

Open **Model downloads → Popular models → 30B class** and select Inkling-2-Mini. Choose **UD-Q4_K_XL** or **UD-Q8_K_XL** for llama-server. On Apple Silicon, choose **4-bit MLX** or **8-bit MLX** for native text and image inference. Both MLX checkpoints passed text, image and streaming smoke tests on an M4 Pro. [Inkling setup and validation](docs/INKLING2-MINI.md)

Tanpopo is a local model service manager written in Go. Its name is the Japanese word for dandelion (たんぽぽ): generated tokens spread outward like dandelion seeds. It manages a cross-platform `llama-server` for GGUF models and a native Swift/MLX `mlx-server` on Apple Silicon.

![Tanpopo TCP Ring discovery, multi-select pairing and streaming chat demo](images/tanpopo-demo.gif)

DEMO uses simulated nodes, models and responses in the actual UI; it is not a speed benchmark or a physical RDMA test. [Distributed inference guide (繁體中文)](docs/MLX-RDMA.md) · [Recreate the demo](scripts/readme-demo/README.md)

The disk-assisted launch profiles use a bounded weight cache for MLX and mmap with automatic GPU placement for llama-server. Small synthetic fixtures have been tested. [Disk-assisted inference and validation limits](docs/DISK-ASSISTED-INFERENCE.md)

## Highlights

- Start, stop, restore, and inspect local model runtimes from one web interface.
- Scan nested GGUF files and complete MLX model directories. GGUF, MLX, and mmproj selectors are alphabetized and display `model name (directory name)` while preserving the full safe path internally. Non-macOS systems hide the Apple Silicon-only `mlx-server` option.
- **Fast GGUF mode** is enabled by default when `mlx-server` loads GGUF. Its model-name-independent tensor capability policy selects INT4, INT8, BF16, and group sizing, then persists converted weights in `.fgguf`. System settings provide Mode 1 (balanced default), Mode 2 (higher accuracy), and Mode 3 (fastest). This general mechanism benefits most GGUF models that mlx-server can parse, but it does not guarantee that every architecture, quantization, or custom checkpoint will load, run faster, or preserve identical accuracy.
- Group mlx-server targets by GGUF and MLX. Language models not yet declared compatible by the runtime remain selectable in an **Untested (N)** group and are validated by an actual load attempt.
- Download public, gated, or private Hugging Face GGUF files and MLX repositories.
- Pick popular GGUF or MLX models from a separate JSON catalog. Each format is grouped into 8B-class, 30B-class, and 70B-and-above tiers, with model names sorted alphabetically inside each tier. The quick picker fills in the Runtime, repository, revision, and GGUF filename without hard-coding model entries in JavaScript.
- When the server supports byte ranges, download large files in 64 MiB segments with at most four workers; otherwise fall back to one stream. Completed queue entries are removed automatically. The desktop app can open the destination folder, while browser mode keeps that action disabled.
- Save reusable launch profiles for context size, GPU layers, threads, KV cache, MTP, and DFlash. Apple Silicon includes native MLX DFlash and MLX MTP profiles.
- Linux Vulkan launch profiles support DSpark for Inkling-2-Mini and DSpine for Qwen3.8-27B. [Target and draft pairings](#dspark-and-dspine)
- Keep the independent DFlash and MMap switches in a compact Advanced settings popover so new options do not continuously lengthen the page.
- Detect DFlash support and require a compatible Draft model before enabling it. The separate MMap switch supports both llama-server and Apple Silicon mlx-server, using file-backed paging to reduce model-loading memory pressure.
- KV Cache, MMap, DFlash, and MTP are integrated end to end across feature defaults, launch profiles, runtime switches, compatibility preflight, runtime arguments, persisted state, and error reporting. The built-in DFlash and MTP modes are mutually exclusive with one another and with KV Cache quantization.
- Automatically discover and download a matching DFlash Draft from the same or a separate Hugging Face repository, verified through metadata and model configuration instead of a hard-coded model list.
- Use an ephemeral local chat with Markdown, math rendering, and separated reasoning from API fields, `<think>` blocks, or `<|channel|>` thought channels. The reasoning panel opens by default while generation is active, shows animated dots, and collapses automatically when generation finishes; token counts and output tokens per second remain visible.
- Starting a model immediately opens a loading notice explaining that large models may require conversion. Runtime testing supports one run, three repeated runs with average and median throughput, or a long-output run requiring at least 500 output tokens.
- Use OpenAI-compatible MLX SSE with early connection establishment and 10-second keep-alive comments. Disconnecting the client signals cancellation to the corresponding request; subsequent Prefill chunks and generation iterations stop after already-submitted GPU work drains.
- Support multiple MLX API users, with a current limit of four concurrent generation requests and per-request memory reservations. Context and memory checks can reduce the current Prefill chunk size without truncating input or changing saved settings.
- Protect the model API with access keys, an IP allowlist, both, or neither.
- Restore the selected Runtime and running state before admin sign-in after restarting Tanpopo. A signed **Remember me** cookie also remains valid across service restarts and is invalidated by credential changes.
- Choose `AUTO`, Traditional Chinese, English, Japanese, or Korean for the management interface.
- Choose among Dandelion, Sky Blue, Sakura Pink, and the dark Midnight Purple theme.
- View CPU, GPU, MEMORY, and network status in a bottom bar refreshed every three seconds. Utilization uses muted green, yellow, and red bands at 50% and 80%.
  On macOS, MEMORY excludes file-backed cache and purgeable pages, while retaining wired and physical compressed memory. Pre-launch memory protection uses a separate available-memory reading, not the displayed percentage. See [System memory metrics](docs/SYSTEM-METRICS.md) (Traditional Chinese) for calculation details and the distinction from memory pressure.
- Inspect read-only OS, kernel, architecture, hostname, CPU, GPU, memory, network interface, and reachable management URL details under **System settings → System information**. Loopback URLs are omitted from shared URL lists.
- Check the latest stable GitHub Release at startup and every hour, including same-day build numbers. Under **System settings → About**, choose **Update and restart** to download and verify the platform package, close the app, install, and relaunch. macOS also checks signing identity and Gatekeeper; macOS/Linux attempt rollback if the new app fails startup checks. On Windows x64, extract the entire ZIP into a writable folder and run `Tanpopo.exe`. Existing MSI users must migrate manually once before using in-app updates. Remote updates require administrator sign-in. [Automatic update guide (Traditional Chinese)](docs/APP-UPDATE.md).
- Linux packages include a Vulkan-enabled llama.cpp build path, dependency and GPU-permission checks, a reusable `build-llama-server.sh`, and DRM GPU-utilization fallback when ROCm tools are unavailable.
- On macOS, run as a native AppKit/WKWebView app and optionally remain in the system menu bar.
  In resident mode, the menu-bar dandelion follows GPU utilization only while a managed model is loaded and ready: green below 50%, yellow from 50% to below 80%, and red at 80% or above. No model, loading, startup failure, or unavailable data keeps the original system monochrome icon. It refreshes independently of the web view, including when the main window is hidden. Hover to see the current GPU percentage.

## Public test reports

- [Model compatibility report](https://vaderchen.github.io/Tanpopo/reports/model-compatibility.html): documents the supported scope and compatibility boundaries for native MLX, MLX loading GGUF, llama.cpp GGUF, multimodal projection, KV Cache quantization, and speculative decoding.
- [MLX and GGUF conversion loading speed and computational accuracy](https://vaderchen.github.io/Tanpopo/reports/performance-comparison.html): compares paired 4B, 9B, and 27B models across native MLX, llama.cpp + GGUF, and MLX + Fast GGUF Modes 1–3, including fixed 100-question results, throughput, Fast GGUF size, and process RAM.

Both HTML reports support `AUTO`, Traditional Chinese, and English. Their results are reproducible snapshots for the stated date, hardware, runtime versions, and samples—not a promise that every model or device will behave identically, nor a compatibility, speed, or accuracy guarantee for Fast GGUF.

## Quick start

Development requires Go 1.25 or later and a C/C++ toolchain with CMake. Building `mlx-server` additionally requires Swift 6 and Xcode on Apple Silicon. Packaged deployments carry pinned runtime sources and any available prebuilt binaries.

```bash
cd /path/to/Tanpopo
./run.command
```

The first launch creates `agent.properties` from `agent.sample.properties`. The management service listens on `0.0.0.0:10082` by default and is available locally at:

```text
http://127.0.0.1:10082
```

On a fresh installation, a macOS server defaults to `mlx-server`; other server platforms default to `llama-server`. This follows the machine running Tanpopo, not the browser's operating system. Saved Runtime selections are preserved, and no model is started solely by choosing this default.

Admin sign-in is off by default on new installations (`disable_authentication: true`), so the management interface opens without a login prompt. An explicitly saved authentication setting is preserved. Before allowing LAN access or enabling a reverse proxy, turn on **System settings → Admin sign-in** and set a new password; the default listener accepts connections on all interfaces. Template credentials remain local and are not suitable for network exposure. Disabling sign-in later still requires confirmation, and model API access-key/IP policies remain separate.

On macOS, resident mode places Tanpopo in the system menu bar. Closing the window then hides only the UI; use **Quit Tanpopo** from the menu to stop the service completely. Resident mode is off by default.

```bash
TANPOPO_UI=shell ./run.command  # Force foreground shell mode
TANPOPO_UI=gui ./run.command    # Force the native UI where supported
```

The application version uses `1.YY.MMDD build HHmm`, and GitHub tags use `v1.YY.MMDD-build-HHmm`. `run.command`, `run.sh`, `build.command`, and `pack.command` derive both values in the `Asia/Taipei` time zone. Set `TANPOPO_VERSION` or `TANPOPO_BUILD` only when intentionally producing a fixed release. Update checks compare both the date version and build number, so a later release from the same day is detected; drafts and prereleases are not treated as latest.

Automatic updating starts with **1.26.1003 build 0108**. If you use an older release, first install this version from [GitHub Releases](https://github.com/VaderChen/Tanpopo/releases/latest); future updates can use **System settings → About → Update and restart**. Background version checks only notify you. Development checkouts cannot update themselves, and Windows/Linux installer execution still requires platform-specific validation. See the [update guide](docs/APP-UPDATE.md) for data preservation, rollback behavior, and installation requirements.

Official Linux x64 packages check and install missing compiler, CMake, Vulkan header, shader compiler, and GPU permission prerequisites. They use a packaged Vulkan runtime when present, otherwise build the pinned llama.cpp source locally through `build-llama-server.sh`.

## Model runtimes

### llama-server

`llama-server` provides the broadest GGUF and platform compatibility. The default GGUF directory is `~/services/models`. Tanpopo combines a selected model with a saved launch profile only when starting the runtime. Multimodal models may select a matching `mmproj` file.

DFlash is off by default. Tanpopo inspects model architecture and pairing metadata before enabling the switch. If the required Draft GGUF is missing, the switch is reset and the UI asks the user to download it.

MMap is a separate switch in the runtime page's Advanced settings popover, is off by default, and supports both `llama-server` and Apple Silicon `mlx-server`. llama-server uses `--load-mode mmap`; mlx-server maps supported safetensors and directly usable GGUF weights as file-backed pages. Launch profiles can use Auto or a 4, 8, 16, 24, 32, 48, 64, 96, or 128 GB memory reserve target. llama-server uses `--fit-target` to configure GPU Layers, while mlx-server uses physical memory minus the reserve as its MLX allocation target. This value is not a hard runtime memory limit. First-token latency and generation speed still depend on storage performance and page pressure.

Launch profiles select Q8 or Q4 KV Cache. A separate Advanced settings switch decides whether the selected format is used for the current launch; turning it off keeps the cache unquantized. Q4 saves more memory, while Q8 preserves more precision. KV Cache quantization and DFlash are mutually exclusive in both the UI and backend.

#### DSpark and DSpine

Both GGUF pairs below passed inference tests through Tanpopo on a Radeon 8060S. Install the corresponding `llama-server` engine and draft, then select the matching target model and launch profile on the runtime page.

| Speculative decoding mode | Verified target | Draft and setup |
| --- | --- | --- |
| **DSpark** (`draft-dspark`) | Inkling-2-Mini `UD-Q4_K_XL` | The original Q8_0 draft proposes 2–7 tokens per round, depending on acceptance. The release provides the Vulkan engine and an optional patch for the experimental cross-layer draft. [Set up DSpark](scripts/inkling-runtime/README.md) |
| **DSpine** (`draft-dspine`) | Qwen3.8-27B `UD-Q4_K_M` | Build the DSpine engine from source and convert the matching Tencent draft. The verified profile uses a Q4_K_M draft and proposes up to 6 tokens per round. [Build and select DSpine](docs/DSPINE.md#重建與切換) |

The Swift MLX runtime also has experimental support for Inkling DSpark and Tencent Qwen DSpine from safetensors. Inkling accepts an optional cross-layer adapter. Apple Silicon inference and throughput are pending verification. [MLX model pairs and launch commands](docs/DSPINE.md#swift-mlx-實驗模式)

### mlx-server

`mlx-server` is a native Apple Silicon runtime built with Swift, SwiftNIO, and MLX Swift. It does not invoke Python, pip, or `mlx_lm.server`. It accepts complete MLX directories from `~/services/mlx-models` and supported GGUF files from the regular GGUF directory. Native MLX model types are reported dynamically by the bundled `mlx-swift-lm 3.31.4` registries and include multimodal Gemma 4. The runtime currently reports direct GGUF support for Gemma, Llama, Mimo, MiniCPM, Mistral, Qwen 2, Qwen 3, Qwen 3.5, and SmolLM3; other detected language models remain selectable in an Untested group and are validated by a real load attempt. When exactly one compatible `mmproj` is present beside a GGUF, mlx-server attaches it automatically. With no `mmproj`, the model loads as a text-only LLM; multiple candidates are never guessed.

**Fast GGUF mode** is the general GGUF optimization entry point for mlx-server and is enabled by default when a GGUF target is selected. A separate **Fast GGUF strategy** card in System settings stores both the default toggle and one of three strategies:

- **Mode 1 (balanced default)**: reuse representable K-Quant source 4-bit blocks at their required group 32; use group 64 for the remaining low-bit tensors.
- **Mode 2 (higher accuracy)**: requantize low-bit sources to INT8 with group 64.
- **Mode 3 (fastest)**: requantize low-bit sources to INT4 with strategy-controlled group 32, regardless of a manual group-size argument.

Disabling Fast GGUF uses the general `auto + group auto + recurrent off` conversion path. Every strategy follows tensor dtype, shape, source blocks, and architecture metadata rather than model filenames. The 32-element group in reused Q4_K data is defined by the source sub-block format and does not imply global group 32. The `quality` profile uses FP32 reference weights for diagnostics and is not a normal performance mode.

The strategy applies without per-model special cases and helps most GGUF models that mlx-server can parse, but it is not a compatibility, speed, or accuracy guarantee. DFlash continues to require an MLX safetensors target and a compatible Draft model. MTP supports compatible native MLX Target/Draft pairs and GGUF files whose architecture metadata and tensor contract expose embedded prediction layers; pairing is validated from metadata and shapes rather than filenames.

For mlx-server, enabling KV Cache quantization applies the profile's Q8 or Q4 mode with a group size of 64 and delayed quantization after 2,048 tokens. The profile Context Size becomes the quantized KV Cache limit.

Qwen3.8-Flash-Next (`qwen4exp`) adds MTP code paths for llama-server and Swift MLX, including split GGUF files and external shared drafts. The MLX text path uses greedy sampling and a block size of two. Validation covers compilation and static checks. [Implementation and validation scope](docs/QWEN4-EXP-MTP.md)

KV Cache, MMap, DFlash, and MTP are first-class Tanpopo features rather than undocumented command-line flags. Settings persist model-feature defaults, launch profiles define detailed parameters, and the runtime page can override them for one load. The backend validates incompatible combinations, builds the runtime arguments, persists state, and reports failures to the UI.

Supported compatibility endpoints include:

```text
GET  /health
GET  /v1/health
GET  /props
GET  /v1/props
GET  /models
GET  /v1/models
POST /chat/completions
POST /v1/chat/completions
POST /v1/completions
POST /completion
```

Use the Base URL shown in Runtime status, normally `http://127.0.0.1:8080/v1`. `/models` and `/v1/models` return the currently loaded model ID for clients that support model discovery.

MLX context discovery reports `context_length`, `max_model_len`, and `meta.n_ctx` on each model entry. `/props` and `/v1/props` also expose `default_generation_settings.n_ctx`; health responses include `context_length` and `max_model_len`. These fields share the effective input-plus-output token limit used by request validation, resolved from the launch limit and MLX, GGUF, or Fast GGUF model metadata. Unknown limits are omitted rather than guessed. Memory checks and four-request concurrency limits remain separate; restart the runtime after updating to enable the new response fields.

The single-model MLX runtime always uses its currently loaded model for Chat Completion and Completion requests. If a client omits `model`, leaves it blank, or sends an unknown or stale model name, the request falls back to the loaded model instead of returning a model-mismatch error. JSON responses and SSE chunks report the actual model ID; this does not load or switch models, and request-format, security, and resource checks remain in effect.

For `/v1/chat/completions`, `stream: true` establishes OpenAI-compatible SSE after request-format checks, model resolution, and generation-slot admission, without waiting for Tokenization or Prefill. A keep-alive comment is sent when the stream opens and every 10 seconds afterward; the initial assistant-role chunk is retained, and generated text streams as it becomes available. Neither keep-alive comments nor the role chunk count as generated answer text, and they do not eliminate long-context time to first token.

The HTTP layer continues reading connections while responses are pending so that a client disconnect can signal request-scoped cancellation during input preparation, Prefill, or generation. Canceling one request does not stop the runtime or cancel other users' work. Already-submitted GPU work must drain; overall GPU utilization need not immediately fall to zero. HTTP/1 Keep-Alive and pipelined requests preserve response ordering with bounded per-connection buffering.

The MLX runtime specification requires multi-user support, with a current limit of four concurrent generation requests; a fifth receives HTTP 429. Context and memory-budget checks run before model forward evaluation. Supported paths can reduce the current request's Prefill chunk size without truncating input or changing saved settings or calibration results; paths without declared chunking support are estimated conservatively using the complete input. Available memory may reject a request before all four slots are occupied.

Non-streaming context or estimated-memory violations return HTTP 413, and memory-pressure violations during inference return HTTP 503. Errors after SSE starts are reported through SSE error events rather than successful completion. See the [MLX runtime specification](docs/MLX-RUNTIME-SPEC.md) and [API latency and cancellation troubleshooting](docs/MLX-RUNTIME-TROUBLESHOOTING.md), both in Traditional Chinese. These request-time checks are separate from the optional pre-launch memory pressure protection described below.

## Distributed MLX inference (experimental)

TCP Ring supports two to eight Apple Silicon Macs. JACCL RDMA uses two. Update participating servers to the same runtime. In the TCP Ring panel, discover the nodes, select the target model and peers, then pair and enable them. The initiating server checks model contents and sends a separate copy to peers when necessary. [Setup, protocol and validation](docs/MLX-RDMA.md)

Sharding covers compatible safetensors, GGUF, Fast GGUF and speculative decoding configurations. The coordinator runs the draft model and retains responsibility for special layers, experts and KV cache. Discovery and model transfers assume a trusted LAN. Inkling currently uses single-machine inference. [Format and cluster validation](docs/MLX-CLUSTER-FORMATS-VALIDATION.md)

The runtime reuses control tensors and buffers. Additional changes reduce repeated model indexing, metadata reads and streaming work. Compatible SwiGLU layers share a fused implementation, and DFlash verification needs fewer intermediate synchronizations. [MLX measurements](docs/MLX-FUNCTION-OPTIMIZATION.md) · [Project benchmarks](docs/PROJECT-FUNCTION-OPTIMIZATION.md) · [Splash implementation notes](docs/SPLASH-MLX-OPTIMIZATION.md)

## Settings and model management

### Settings autosave

Switches, dropdowns, and theme choices on **System settings** save automatically; the original Save buttons remain available for text fields and manual saves. Writes are queued and limited to changed options and required mutually exclusive settings. Unfinished text fields are not submitted or cleared. Failed saves restore the option and display an error. Destructive actions still require confirmation; re-enabling sign-in requires a new password and its confirmation first. **Clear Access Token** is now a button that immediately clears the saved token after confirmation.

Autosave does not start a model, download, calibration, or reverse proxy, and does not save launch-profile edits on other pages. The NetPass policy acknowledgment remains an explicit per-connection action.

### Performance calibration and memory pressure protection

**System settings → Model sources and settings** contains **Enable performance calibration**, enabled by default for new installations; an explicitly saved off setting is preserved. It enables the manual calibration entry point and reuse of saved results, not automatic first-launch testing.

Open **Calibrate performance** from Runtime even without a loaded model. Select multiple models and filter by All, GGUF, or MLX without losing selections. Only an actually loaded model is preselected. The application chooses a compatible server/profile: ordinary GGUF prefers llama-server, while native MLX and Fast GGUF fallback use mlx-server. A compatible loaded configuration is reused as the baseline.

Each model compares three configurations with three runs each. The dialog shows per-test progress and completion checks; tests without a measured percentage use indeterminate progress. Results expose each speed, average, median, improvement, and the recommended settings. The best median configuration is saved and automatically applied on later launches with the same hardware, runtime, model path, and launch parameters. Different configurations may require runtime restarts. After the batch, the previous loaded model or unloaded state is restored. Results are workload-specific, not a universal speed guarantee.

**Experimental features → Memory pressure protection** is off by default and persists when enabled. Before launch it estimates model and companion memory needs, reserves at least 2 GiB or 8% of physical RAM, and may reduce Context or Batch/Prefill, disable MTP/DFlash, or refuse an unsafe launch. Actual adjustments are shown. It is a pre-launch estimate, not a runtime memory cap or continuous OOM monitor.

### Fast GGUF fallback

**Remove original GGUF after conversion** is an opt-in, persistent experimental setting. After confirmation, source removal occurs only after the Fast GGUF shards, manifest, standalone startup assets, and successful model load have been verified. If the original GGUF is missing, complete Fast GGUF packages remain selectable and reloadable through mlx-server, under GGUF. New conversions use manifest schema 4; schema 3 requires complete startup assets, and schema 2 is not a standalone fallback.

Fast GGUF is an internal Apple Silicon format, not a llama.cpp-compatible GGUF. Embedded MTP is not supported through the fallback. Reusing llama.cpp or converting again requires the original GGUF. Removing the last Fast GGUF after its source was deleted leaves no loadable model. See [Fast GGUF format](mlx-server/FGGUF-FORMAT.md).

### Repository search and favorites

The download page searches Hugging Face repositories by keyword and GGUF/MLX format, with download-count, like-count, or alphabetical sorting. **Select** fills in the repository and revision `main`, then closes the dialog. Reopening it on the same page preserves the query and results; this is not permanent search-history storage across page reloads.

The GGUF filename dropdown scans the repository/revision, prefers `Q4_0`, and otherwise selects the first sorted entry—not a fixed `Q4_K_M` fallback. Refresh rescans and keeps the current filename if it still exists. **Add to favorites** and the catalog stars persist format, repository, and revision locally. Removal requires confirmation; built-in entries return to the catalog, while manually added entries leave the favorites list. Downloaded models are not deleted.

## API security

Settings provides two independent controls:

| Access key | IP allowlist | Result |
| --- | --- | --- |
| Off | Off | No additional restriction |
| On | Off | A valid Bearer or `X-OpenLoader-Key` value is required |
| Off | On | The direct client IP must match the allowlist |
| On | On | Both checks must pass |

Issued key plaintext is shown once. Only a SHA-256 hash is persisted. IPv4, IPv6, CIDR ranges, wildcard suffixes, and `*` are supported in the allowlist. Runtime policy snapshots are fail-closed if enabled but missing or invalid.

## NetPass reverse proxy

The optional NetPass page is available only when administrator sign-in and model API Access Key validation are both enabled. The page checks those prerequisites when the user requests activation, displays a multilingual policy and responsibility notice, and requires an explicit acknowledgment before the reverse proxy can start. Once connected, it reveals the assigned public NetPass URL; enabling the service makes both the local management interface and API calls reachable from the public network.

NetPass is a technical collaboration between Tanpopo and Mars Semi Corp. for technical exchange and experimental use. It is currently provided without charge; Mars Semi Corp. may revise its usage policy at any time and will announce material changes separately. Users are responsible for evaluating the need, applying appropriate security controls, and accepting network-security risks. Mars Semi Corp. and Tanpopo accept no liability for security incidents, data exposure, or other losses arising from use of the service.

NetPassClient is a separate closed-source component. Its source, binaries, credentials, and official packaging process are not part of this repository and are not synchronized to GitHub. Official signed installers may include a controlled platform-specific binary. Its server API key is stored only in restricted local configuration and is never returned as plaintext by the management API.

## Local data

Runtime selections and desired running state are saved in `data/runtime_state.json`. General settings are written atomically to `data/settings.json`; admin authentication remains in `agent.properties`; API access policy is stored separately with restricted file permissions. Chat messages are not persisted.

## Building

```bash
go build -buildvcs=false -trimpath -o bin/Tanpopo ./src/cmd/llamaloader
./scripts/build-mlx-server-runtime.sh  # Apple Silicon only
```

`run.command` calls `build.command --runtime` first. A runtime is reused only when its pinned version matches and no source file is newer than the prebuilt binary; otherwise it is rebuilt automatically. Set `TANPOPO_REBUILD_RUNTIMES=1` to force a runtime rebuild.

Full builds (`build.command` / `build.sh`) and official packaging (`pack.command`, when available) empty the project's `dist/` once after initial checks and before producing new artifacts. Previous contents, including hidden files and signed installers, are permanently removed; copy anything you need elsewhere first. Cleanup refuses a symlink or non-directory `dist/` and does not touch settings, models, `bin/`, or runtime caches. `build.command --check`, `build.command --runtime`, and normal app startup do not perform this cleanup. The shared cleanup entry is `clean.command --dist`; running `clean.command` without arguments retains its full-clean behavior.

## License and notices

See [LICENSE.en.md](LICENSE.en.md), [COMMERCIAL-LICENSE.md](COMMERCIAL-LICENSE.md), and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Bundled runtime components retain their respective upstream licenses. Security reporting and local secret-handling guidance are documented in [SECURITY.md](SECURITY.md).
