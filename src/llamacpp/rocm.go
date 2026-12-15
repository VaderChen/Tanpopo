package llamacpp

import (
	"errors"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

// ConfigureAccelerators 在公開入口開始服務前綁定引擎與卸載程序。
func (m *Manager) ConfigureAccelerators(root string, stop func()) {
	m.rocmRoot, m.stopImageWorker = root, stop
}

// 僅修改子程序環境，切回 Vulkan 時不會載入 HIP 函式庫。
func ROCmEnvironment(root, engine string) []string {
	core := filepath.Join(root, "sdk", "_rocm_sdk_core")
	math := filepath.Join(root, "sdk", "_rocm_sdk_libraries", "lib")
	paths := []string{engine, math, filepath.Join(core, "lib")}
	if prev := os.Getenv("LD_LIBRARY_PATH"); prev != "" {
		paths = append(paths, prev)
	}
	env := append(os.Environ(), "ROCM_PATH="+core, "LD_LIBRARY_PATH="+strings.Join(paths, ":"), "GGML_BACKEND_PATH="+filepath.Join(engine, "libggml-hip.so"))
	for name, key := range map[string]string{"rocblas": "ROCBLAS_TENSILE_LIBPATH", "hipblaslt": "HIPBLASLT_TENSILE_LIBPATH"} {
		dirs, _ := filepath.Glob(filepath.Join(math, name, "library", "gfx*"))
		if len(dirs) == 1 {
			env = append(env, key+"="+dirs[0])
		}
	}
	return env
}

// 舊站台用首個參數選擇 Vulkan 啟動腳本。只轉換已配對的模型參數，
// 不執行腳本或沿用其引擎路徑、環境變數。
func rocmTextArgs(args []string, root, models, model string) ([]string, error) {
	args = withoutNamedValueArguments(args, "--device", "-dev", "--openloader-access-control")
	args = append(args, "--device", "ROCm0")
	if !strings.HasPrefix(args[0], "--tanpopo-") {
		return args, nil
	}
	name := strings.TrimPrefix(args[0], "--")
	if filepath.Base(name) != name || !strings.Contains(name, "-vulkan-") {
		return nil, errors.New("請改用標準 GGUF 啟動設定")
	}
	data, err := os.ReadFile(filepath.Join(root, "profiles", name+".conf"))
	if err != nil {
		return nil, errors.New("缺少可轉換的站台設定，請選用標準 GGUF 設定")
	}
	fields := map[string]string{}
	for _, line := range strings.Split(string(data), "\n") {
		key, value, ok := strings.Cut(line, "=")
		if ok {
			fields[key] = strings.TrimSpace(value)
		}
	}
	if !filepath.IsLocal(fields["model"]) || filepath.Join(models, fields["model"]) != filepath.Clean(model) {
		return nil, errors.New("站台設定與模型不符")
	}
	args = args[1:]
	spec := fields["spec_type"]
	draft := fields["draft"]
	if spec == "" && draft == "" {
		return args, nil
	}
	if spec == "" {
		spec = "draft-dspark"
	}
	switch spec {
	case "draft-mtp":
		if draft != "" {
			return nil, errors.New("此 MTP 設定需要內嵌草稿")
		}
	case "draft-dspark":
		if !filepath.IsLocal(draft) {
			return nil, errors.New("草稿路徑無效")
		}
		path, err := resolveModelFile(models, draft, "草稿")
		if err != nil {
			return nil, err
		}
		args = withoutNamedValueArguments(args, "--model-draft", "-md")
		args = append(args, "--model-draft", path)
	default:
		return nil, errors.New("ROCm 引擎不支援此推測模式，請改用標準 GGUF 設定")
	}
	n, err := strconv.Atoi(fields["draft_n_max"])
	if err != nil || n < 1 || n > 999 {
		return nil, errors.New("草稿長度無效")
	}
	args = withoutNamedValueArguments(args, "--spec-type", "--spec-draft-n-max")
	return append(args, "--spec-type", spec, "--spec-draft-n-max", strconv.Itoa(n)), nil
}
