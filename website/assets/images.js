(() => {
  const { api, byId } = window.LlamaLoader;
  const engine = byId("engine");
  const model = byId("model");
  const controls = byId("controls");
  const progress = byId("progress");
  const picture = byId("result");
  const save = byId("save");
  let profiles = [];
  let controller;

  function applyProfile() {
    const profile = profiles.find(p => p.engine === engine.value && p.id === model.value);
    byId("generate").disabled = !profile?.available;
    byId("steps").value = profile?.steps ?? 8;
    byId("steps").disabled = Boolean(profile?.fixed_steps);
    byId("profile").textContent = profile?.available
      ? profile.description
      : "此主機尚未安裝完整的生圖引擎或模型檔。";
  }

  function loadModels() {
    const previous = model.value;
    const choices = profiles.filter(p => p.engine === engine.value);
    model.replaceChildren(...choices.map(p => new Option(p.name + (p.available ? "" : "（未安裝）"), p.id)));
    model.value = (choices.find(p => p.id === previous && p.available) ||
      choices.find(p => p.available) || choices[0]).id;
    applyProfile();
  }

  engine.addEventListener("change", loadModels);
  model.addEventListener("change", applyProfile);
  byId("cancel").addEventListener("click", () => controller?.abort());
  byId("imageForm").addEventListener("submit", async event => {
    event.preventDefault();
    if (controller || byId("generate").disabled) return;
    const [width, height] = byId("size").value.split(" × ").map(Number);
    const seed = byId("seed").valueAsNumber;
    const request = {
      engine: engine.value === "mlx" ? "mlx" : (profiles.some(p => p.engine === "mlx") ? engine.value : undefined), model: model.value, prompt: byId("prompt").value.trim(),
      width, height, steps: byId("steps").valueAsNumber,
      seed: Number.isFinite(seed) ? seed : crypto.getRandomValues(new Uint32Array(1))[0] >>> 1
    };
    if (!request.prompt) {
      progress.textContent = "請輸入提示詞。";
      return;
    }
    controller = new AbortController();
    controls.disabled = true;
    byId("cancel").hidden = false;
    progress.textContent = "正在生成圖片…";
    try {
      const result = await api("/api/images/generate", {
        method: "POST", body: JSON.stringify(request), signal: controller.signal
      });
      picture.src = "data:image/png;base64," + result.png;
      picture.hidden = false;
      byId("empty").hidden = true;
      save.href = picture.src;
      save.download = request.model + "-" + request.seed + ".png";
      save.hidden = false;
      progress.textContent = width + " × " + height + " · " + result.seconds.toFixed(2) + " 秒 · 種子 " + request.seed;
    } catch (error) {
      progress.textContent = error.name === "AbortError" ? "已取消生成" : error.message;
    } finally {
      controller = null;
      controls.disabled = false;
      byId("cancel").hidden = true;
    }
  });

  api("/api/images/models").then(payload => {
    profiles = payload.profiles;
    for (const id of ["mlx", "vulkan", "rocm"]) {
      if (profiles.some(p => p.engine === id)) engine.add(new Option({mlx:"MLX",vulkan:"Vulkan",rocm:"ROCm"}[id], id));
    }
    engine.value = profiles.find(p => p.available && p.engine === "mlx")?.engine ||
      profiles.find(p => p.available)?.engine || engine.value;
    loadModels();
    controls.disabled = false;
  }).catch(error => { progress.textContent = error.message; });
})();
