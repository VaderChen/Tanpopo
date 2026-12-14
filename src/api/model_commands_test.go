package api

import (
	"testing"

	"LlamaLoader/src/domain"
	"LlamaLoader/src/systemmetrics"
)

func TestPreferredCommands(t *testing.T) {
	info := systemmetrics.SystemInfo{Platform: "darwin", Architecture: "arm64", MemoryBytes: 16 << 30}
	const runtime = domain.RuntimeLlamaServer
	models := []domain.ModelFile{{Path: "weights/Qwen4-35B-A3B-UD-Q4_K_XL-00001-of-00002.gguf"}, {Path: "Inkling-2-Mini-UD-Q8_K_XL.gguf"}, {Path: "other.gguf"}}
	commands := []domain.StartupCommand{
		{ID: "strata-qwen4", Runtime: runtime}, {ID: "strata-inkling", Runtime: runtime},
		{ID: "fast", Runtime: runtime, ContextSize: 2048}, {ID: "slow", Runtime: runtime, ContextSize: 8192},
	}
	settings := domain.Settings{AutoCalibrationEnabled: true}
	for i, c := range commands[2:] {
		key, _, _ := performanceCalibrationIdentity(info, models[0].Path, c)
		settings.PerformanceCalibrations = append(settings.PerformanceCalibrations, domain.PerformanceCalibration{
			Key: key, Runtime: runtime, StartupCommandID: c.ID, Model: models[0].Path, MedianTokensPerSecond: float64(10 - i),
		})
	}
	pick := func(i int) string {
		return modelCommands(info, settings, commands, models, runtime)[models[i].Path][""]
	}
	if pick(0) != "fast" || pick(1) != "strata-inkling" || pick(2) != "" {
		t.Fatal("校準、磁碟規劃與通用回退不符預期")
	}
	commands[2].ContextSize++
	if pick(0) != "slow" {
		t.Fatal("不應採用已修改的設定")
	}
	info.CPUModel = "other"
	if pick(0) != "strata-qwen4" {
		t.Fatal("不得跨硬體套用校準")
	}
	info.CPUModel = ""
	settings.AutoCalibrationEnabled = false
	if pick(0) != "strata-qwen4" {
		t.Fatal("停用校準後仍應採用模型配置")
	}
	info.MemoryBytes = 96 << 30
	if pick(0) != "" {
		t.Fatal("不應強制分頁")
	}
}

func TestStrataMLXNeedsFileBackedWeights(t *testing.T) {
	info := systemmetrics.SystemInfo{Platform: "darwin", Architecture: "arm64", MemoryBytes: 16 << 30}
	for _, m := range []domain.ModelFile{{Path: "Qwen4-35B-A3B-4bit", Format: "mlx"}, {Path: "Inkling-2-Mini-4bit", Format: "mlx"}, {Path: "gguf:Qwen4-35B-A3B-UD-Q4_K_XL.gguf", Format: "gguf", ConversionCached: true}} {
		if diskPreset(info, m, domain.RuntimeMLXServer) != "strata-mlx" {
			t.Fatal(m)
		}
		m.Format = "gguf"
		m.ConversionCached = false
		if diskPreset(info, m, domain.RuntimeMLXServer) != "" {
			t.Fatal("原始 GGUF 不可直接分頁")
		}
	}
}

func TestPagedCalibrationCandidates(t *testing.T) {
	for _, c := range []domain.StartupCommand{
		{ID: "strata-mlx", Runtime: domain.RuntimeMLXServer, ExtraArgs: []string{"--prefill-step-size", "64"}},
		{ID: "strata-qwen4", Runtime: domain.RuntimeLlamaServer, Threads: 4, ExtraArgs: []string{"--batch-size", "128", "--ubatch-size", "64"}},
	} {
		choices := performanceCalibrationCandidates(systemmetrics.SystemInfo{LogicalCores: 8}, c)
		if len(choices) != 3 {
			t.Fatal(choices)
		}
		for _, v := range choices {
			if v.Tuning.PrefillStepSize > 128 || v.Tuning.BatchSize > 256 {
				t.Fatal(v)
			}
		}
	}
}
