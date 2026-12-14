(() => {
  const { api, byId, showMessage, formatTime, t } = window.LlamaLoader;
  const LLAMA_RUNTIME = "llama-server";
  const MLX_RUNTIME = "mlx-server";
  const variants = window.TanpopoRuntimeVariants;
  const state = { unavailableReasons: {}, commands: [], modelsByRuntime: {}, selectedID: "" };

  function commandUsesMTP(command) {
    return command?.runtime === MLX_RUNTIME && (command.extra_args || []).some((argument) =>
      /^--mtp-(?:draft|block-size)(?:=|$)/.test(String(argument || "").trim())
    );
  }

  function commandUsesDisk(command) {
    const args = command.extra_args || [];
    if (command.runtime === LLAMA_RUNTIME) return args.includes("--tanpopo-disk-offload");
    let cache = 0;
    for (let i = 0; i < args.length; i++) {
      if (args[i] === "--disk-cache-mb") cache = Number(args[++i]);
    }
    return cache > 0;
  }

  function commandPayload() {
    return {
      runtime: variants.family(byId("commandRuntime").value),
      runtime_variant: variants.isVariant(byId("commandRuntime").value) ? byId("commandRuntime").value : "",
      name: byId("commandName").value.trim(),
      draft_model: byId("commandDraftModel").value.trim(),
      server_host: byId("commandHost").value.trim(),
      server_port: Number(byId("commandPort").value),
      context_size: Number(byId("commandContextSize").value),
      gpu_layers: Number(byId("commandGPULayers").value),
      threads: Number(byId("commandThreads").value),
      mmap_reserve_gb: Number(byId("commandMMapReserve").value),
      kv_cache_quantization: byId("commandKVCacheQuantization").value,
      extra_args: byId("commandExtraArgs").value
        .split(/\r?\n/)
        .map((argument) => argument.trim())
        .filter(Boolean)
    };
  }

  function fillForm(command) {
    state.selectedID = command?.id || "";
    variants.restore(byId("commandRuntime"), command);
    byId("commandName").value = command?.name || "新啟動參數";
    byId("commandDraftModel").value = command?.draft_model || "";
    byId("commandHost").value = command?.server_host || "0.0.0.0";
    byId("commandPort").value = command?.server_port ?? 8080;
    byId("commandContextSize").value = command?.context_size ?? 262144;
    byId("commandGPULayers").value = command?.gpu_layers ?? -1;
    byId("commandThreads").value = command?.threads ?? 0;
    byId("commandMMapReserve").value = command?.mmap_reserve_gb ?? 0;
    byId("commandKVCacheQuantization").value = command?.kv_cache_quantization || "q4";
    byId("commandExtraArgs").value = (command?.extra_args || []).join("\n");
    byId("commandEditorTitle").textContent = command ? "編輯啟動參數" : "新增啟動參數";
    byId("commandUpdatedAt").textContent = command ? `更新於 ${formatTime(command.updated_at)}` : "尚未保存";
    byId("deleteCommandButton").disabled = !command || state.commands.length <= 1;
    byId("saveCommandButton").textContent = command ? "儲存參數" : "建立參數";
    byId("commandMessage").textContent = "";
    renderList();
    renderRuntimeFields();
    renderPreview();
  }

  function renderList() {
    const container = byId("commandList");
    container.replaceChildren();
    state.commands.forEach((command) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "command-list-item";
      button.classList.toggle("active", command.id === state.selectedID);
      const name = document.createElement("strong");
      name.textContent = command.name;
      const summary = document.createElement("span");
      const runtimeLabel = variants.label(variants.optionValue(command), command);
      const mmapReserve = command.mmap_reserve_gb > 0 ? ` · ${t("MMap 保留")} ${command.mmap_reserve_gb} GB` : "";
      const diskMode = commandUsesDisk(command);
      const kvCache = command.kv_cache_quantization
        ? ` · KV Cache ${command.kv_cache_quantization.toUpperCase()}`
        : "";
      summary.textContent = `${runtimeLabel} · ${command.server_host}:${command.server_port} · Context ${command.context_size}${command.draft_model ? " · Draft" : ""}${mmapReserve}${kvCache}${diskMode ? " · 磁碟輔助" : ""}`;
      const reason = state.unavailableReasons[command.id];
      if (reason) summary.textContent += ` · 不可用：${reason}`;
      button.append(name, summary);
      button.addEventListener("click", () => fillForm(command));
      container.append(button);
    });
  }

  function renderPreview() {
    const command = commandPayload();
    variants.updateLabel(byId("commandRuntime"), command);
    const isMLX = command.runtime === MLX_RUNTIME;
    let extraArgs = command.extra_args;
    const llamaDiskMode = !isMLX && extraArgs.includes("--tanpopo-disk-offload");
    if (llamaDiskMode) {
      const filtered = [];
      for (let i = 0; i < extraArgs.length; i++) {
        const arg = extraArgs[i];
        const name = arg.split("=", 1)[0];
        if (["--load-mode", "-lm", "--tensor-read-lazy", "--lazy-mode", "-lzm", "--fit-target", "-fitt", "--n-gpu-layers", "--gpu-layers", "-ngl"].includes(name)) {
          if (!arg.includes("=")) i++;
          continue;
        }
        if (["--fit", "-fit"].includes(name)) {
          if (!arg.includes("=") && ["on", "off"].includes(extraArgs[i + 1]?.toLowerCase())) i++;
          continue;
        }
        if (["--tanpopo-disk-offload", "--no-warmup", "--mmap", "--no-mmap", "--mlock", "--direct-io", "--no-direct-io", "-dio", "-ndio"].includes(name)) continue;
        filtered.push(arg);
      }
      extraArgs = filtered;
      extraArgs.push("--load-mode", "mmap", "--lazy-mode", "on", "--no-warmup");
    }
    if (variants.isVariant(command.runtime_variant)) {
      extraArgs = extraArgs.filter((argument, index, all) => {
        const managed = (value) => /^(?:--parallel|-np|--device|-dev|--tanpopo-amd-mode)(?:=|$)/.test(value);
        return !managed(argument) && !(index > 0 && managed(all[index - 1]) && !all[index - 1].includes("="));
      });
      extraArgs.push("--device", variants.mode(command) === "strix-halo"
        ? "<偵測到的 Strix Halo GPU>" : "<偵測到的 AMD Vulkan GPU>", "--parallel", "4");
    }
    const args = [
      ...withoutManagedKVCacheArguments(extraArgs),
      "--model", isMLX ? "<選擇的 MLX 模型目錄或 GGUF>" : "<選擇的 GGUF>"
    ];
    if (!isMLX) args.push("--alias", "<GGUF 檔名>");
    if (command.draft_model) {
      if (isMLX && !commandUsesMTP(command)) args.push("--model-type", "text");
      args.push(isMLX
        ? (commandUsesMTP(command) ? "--mtp-draft" : "--dflash-draft")
        : "--model-draft", command.draft_model);
    }
    args.push("--host", command.server_host || "<Host>", "--port", String(command.server_port || "<Port>"));
    if (isMLX) {
      args.push("--context-size", String(command.context_size || "<Context>"));
      if (command.kv_cache_quantization) {
        args.push(
          "--kv-bits", command.kv_cache_quantization === "q4" ? "4" : "8",
          "--kv-group-size", "64",
          "--quantized-kv-start", "2048"
        );
        if (!command.draft_model) {
          args.push("--max-kv-size", String(command.context_size || "<Context>"));
        }
      }
    } else {
      args.push("--ctx-size", String(command.context_size || "<Context>"));
      if (command.kv_cache_quantization) {
        const cacheType = command.kv_cache_quantization === "q4" ? "q4_0" : "q8_0";
        args.push("--cache-type-k", cacheType, "--cache-type-v", cacheType, "--flash-attn", "on");
      }
      if (llamaDiskMode && args.some((arg) => ["--cpu-moe", "-cmoe"].includes(arg))) {
        args.push("--fit", "off");
      } else if (command.mmap_reserve_gb > 0 || llamaDiskMode) {
        args.push(
          "--fit", "on",
          "--fit-target", String((command.mmap_reserve_gb || 4) * 1024)
        );
      } else {
        args.push("--n-gpu-layers", String(Number.isFinite(command.gpu_layers) ? command.gpu_layers : "<GPU Layers>"));
      }
      if (command.threads > 0) args.push("--threads", String(command.threads));
    }
    byId("commandPreview").textContent = [isMLX ? "mlx-server" : "llama-server", ...args].join(" ");
  }

  function renderRuntimeFields() {
    const isMLX = byId("commandRuntime").value === MLX_RUNTIME;
    byId("gpuLayersField").hidden = isMLX;
    byId("threadsField").hidden = isMLX;
    byId("commandDraftLabel").textContent = isMLX
      ? "DFlash／MTP Draft 模型（目錄或 GGUF）"
      : "Draft GGUF（選用）";
    byId("commandDraftHelp").textContent = isMLX
      ? "選擇 MLX 模型根目錄內與 Target 相容的 Draft；含 --mtp-block-size 時使用 MTP，其他 Draft Profile 使用 DFlash。留空時使用一般生成。"
      : "DFlash／外部 MTP 請選擇配對的 Draft GGUF；Qwen4-Exp MTP 使用同模型的 shared 頭。";
    byId("commandDraftModel").placeholder = isMLX
      ? "例如 mlx-community/qwen3-6-35b-a3b-mtp-4bit"
      : "例如 Qwen3-4B-DFlash.gguf";
    renderDraftOptions();
  }

  function withoutManagedKVCacheArguments(arguments) {
    const managed = new Set([
      "--alias", "-a",
      "--cache-type-k", "-ctk", "--cache-type-v", "-ctv",
      "--kv-bits", "--kv-group-size", "--kv-scheme", "--quantized-kv-start"
    ]);
    const filtered = [];
    for (let index = 0; index < arguments.length; index += 1) {
      const argument = String(arguments[index] || "").trim();
      const name = argument.split("=", 1)[0];
      if (!managed.has(name)) {
        filtered.push(arguments[index]);
        continue;
      }
      if (!argument.includes("=") && index + 1 < arguments.length) index += 1;
    }
    return filtered;
  }

  function renderDraftOptions() {
    const runtimeName = variants.family(byId("commandRuntime").value);
    const models = state.modelsByRuntime[runtimeName] || [];
    const datalist = byId("draftModelOptions");
    datalist.replaceChildren();
    models
      .filter((model) => runtimeName === MLX_RUNTIME || !/(^|[\/_.-])mmproj([\/_.-]|$)/i.test(model.path))
      .forEach((model) => {
        const option = document.createElement("option");
        option.value = model.path;
        datalist.append(option);
      });
  }

  async function loadCommands(preferredID = "") {
    const payload = await api("/api/startup-commands");
    variants.apply(byId("commandRuntime"), payload.capabilities, payload.commands || []);
    state.unavailableReasons = payload.unavailable_reasons || {};
    state.commands = payload.commands || [];
    const selected = state.commands.find((command) => command.id === preferredID)
      || state.commands.find((command) => command.id === state.selectedID)
      || state.commands[0];
    fillForm(selected);
  }

  async function loadModels() {
    const [llamaPayload, mlxPayload] = await Promise.all([
      api(`/api/models?runtime=${encodeURIComponent(LLAMA_RUNTIME)}`),
      api(`/api/models?runtime=${encodeURIComponent(MLX_RUNTIME)}&role=draft`)
    ]);
    state.modelsByRuntime[LLAMA_RUNTIME] = llamaPayload.models || [];
    state.modelsByRuntime[MLX_RUNTIME] = mlxPayload.models || [];
    renderDraftOptions();
  }

  byId("newCommandButton").addEventListener("click", () => fillForm(null));
  byId("commandForm").addEventListener("input", () => {
    renderRuntimeFields();
    renderPreview();
  });
  byId("commandForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = byId("saveCommandButton");
    button.disabled = true;
    byId("commandMessage").textContent = "";
    try {
      const path = state.selectedID
        ? `/api/startup-commands/${encodeURIComponent(state.selectedID)}`
        : "/api/startup-commands";
      const saved = await api(path, {
        method: state.selectedID ? "PUT" : "POST",
        body: JSON.stringify(commandPayload())
      });
      await loadCommands(saved.id);
      byId("commandMessage").textContent = "啟動參數已保存。";
      showMessage("啟動參數已保存");
    } catch (error) {
      byId("commandMessage").textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });

  byId("deleteCommandButton").addEventListener("click", async () => {
    if (!state.selectedID || !window.confirm("確定要刪除這組啟動參數嗎？")) return;
    const button = byId("deleteCommandButton");
    button.disabled = true;
    try {
      await api(`/api/startup-commands/${encodeURIComponent(state.selectedID)}`, { method: "DELETE" });
      state.selectedID = "";
      await loadCommands();
      showMessage("啟動參數已刪除");
    } catch (error) {
      showMessage(error.message, "error");
    } finally {
      button.disabled = state.commands.length <= 1;
    }
  });

  Promise.all([loadModels(), loadCommands()]).catch((error) => showMessage(error.message, "error"));
})();
