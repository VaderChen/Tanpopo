package api

import (
	"path/filepath"
	"strings"

	"LlamaLoader/src/domain"
	"LlamaLoader/src/systemmetrics"
)

// Rank only matching calibrations. A changed command, machine or runtime invalidates a measurement.
func modelCommands(info systemmetrics.SystemInfo, settings domain.Settings, commands []domain.StartupCommand, models []domain.ModelFile, runtimeName string) map[string]map[string]string {
	byID := make(map[string]domain.StartupCommand)
	for _, c := range commands {
		if c.Runtime == runtimeName {
			byID[c.ID] = c
		}
	}
	result := make(map[string]map[string]string)
	set := func(path, variant, id string) {
		if result[path] == nil {
			result[path] = make(map[string]string)
		}
		result[path][variant] = id
	}
	for _, m := range models {
		if id := diskPreset(info, m, runtimeName); id != "" {
			if c, ok := byID[id]; ok && c.RuntimeVariant == "" {
				set(m.Path, "", id)
			}
		} else if runtimeName == domain.RuntimeLlamaServer && strings.HasPrefix(strings.ToLower(filepath.Base(m.Path)), "inkling-2-mini-") {
			if _, ok := byID["inkling2-mini"]; ok {
				set(m.Path, "", "inkling2-mini")
			}
		}
	}
	if !settings.AutoCalibrationEnabled {
		return result
	}
	type pair struct{ model, variant string }
	best := make(map[pair]domain.PerformanceCalibration)
	for _, p := range settings.PerformanceCalibrations {
		c, ok := byID[p.StartupCommandID]
		if !ok || p.Runtime != runtimeName || p.MedianTokensPerSecond <= 0 || validatePerformanceTuning(runtimeName, p.Tuning) != nil {
			continue
		}
		key, _, _ := performanceCalibrationIdentity(info, p.Model, c)
		if key != p.Key {
			continue
		}
		k := pair{p.Model, c.RuntimeVariant}
		old := best[k]
		if p.MedianTokensPerSecond > old.MedianTokensPerSecond || (p.MedianTokensPerSecond == old.MedianTokensPerSecond && p.UpdatedAt.After(old.UpdatedAt)) {
			best[k] = p
		}
	}
	for _, m := range models {
		for _, variant := range []string{"", domain.RuntimeVariantAMDVulkan} {
			if p, ok := best[pair{m.Path, variant}]; ok {
				set(m.Path, variant, p.StartupCommandID)
			}
		}
	}
	return result
}

func diskPreset(info systemmetrics.SystemInfo, m domain.ModelFile, runtimeName string) string {
	if info.Platform != "darwin" || info.Architecture != "arm64" || info.MemoryBytes == 0 {
		return ""
	}
	name := strings.TrimPrefix(strings.ToLower(filepath.Base(m.Path)), "gguf:")
	for _, family := range []string{"qwen4-35b-a3b", "inkling-2-mini"} {
		if !strings.HasPrefix(name, family+"-") {
			continue
		}
		for _, bits := range []string{"4", "8"} {
			// Strata estimates GGUF. For native MLX also check actual weight bytes plus headroom.
			if !strings.Contains(name, "-ud-q"+bits+"_k_xl") && !strings.HasSuffix(name, "-"+bits+"bit") {
				continue
			}
			if info.MemoryBytes >= strataResidentGiB[family+"-"+bits]<<30 && m.Size <= int64(info.MemoryBytes)-(4<<30) {
				return ""
			}
			if runtimeName == domain.RuntimeMLXServer {
				if m.Format == "mlx" || m.ConversionCached {
					return "strata-mlx"
				}
				return ""
			}
			if family == "qwen4-35b-a3b" {
				return "strata-qwen4"
			}
			return "strata-inkling"
		}
	}
	return ""
}
