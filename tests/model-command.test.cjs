const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

test("模型切換會重選同引擎的參數，執行中保留現有設定", () => {
  const source = fs.readFileSync(path.join(__dirname, "../website/assets/runtime.js"), "utf8");
  const nodes = {runtimeSelect: {value: "mlx-server"}, commandSelect: {value: ""}};
  const state = {
    preferredCommands: {a: {"": "best"}, b: {"": "wrong-engine"}},
    commands: [
      {id: "best", runtime: "mlx-server"},
      {id: "mlx-default", runtime: "mlx-server"},
      {id: "wrong-engine", runtime: "llama-server"},
      {id: "default", runtime: "llama-server"}
    ],
    runtime: {running: false}, unavailableReasons: {}
  };
  let model = "a";
  const select = vm.runInNewContext(
    source.slice(source.indexOf("  function selectModelCommand("), source.indexOf("  async function loadModels(")) + "\nselectModelCommand",
    {state, byId: id => nodes[id], selectedModel: () => ({path: model}), MLX_RUNTIME: "mlx-server",
      variants: {optionValue: c => c.runtime, isVariant: () => false, updateLabel() {}}});
  select();
  assert.equal(nodes.commandSelect.value, "best");
  model = "b";
  select();
  assert.equal(nodes.commandSelect.value, "mlx-default");
  model = "a";
  state.unavailableReasons.best = "unavailable";
  select();
  assert.equal(nodes.commandSelect.value, "mlx-default");
  nodes.runtimeSelect.value = "llama-server";
  select();
  assert.equal(nodes.commandSelect.value, "default");
  state.runtime.running = true;
  model = "b";
  select();
  assert.equal(nodes.commandSelect.value, "default");
});
