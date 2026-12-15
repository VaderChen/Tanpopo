package api

import (
	"LlamaLoader/src/llamacpp"
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"image/png"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"time"
)

func (s *Server) rocmCapabilities() map[string]bool {
	root := filepath.Join(filepath.Dir(s.agentConfigPath), "rocm-runtime")
	_, err := os.Stat("/dev/kfd")
	ok := runtime.GOOS == "linux" && err == nil
	ready := func(dir, bin string) bool {
		info, err := os.Stat(filepath.Join(root, dir, bin))
		return ok && err == nil && info.Mode().IsRegular() && info.Mode()&0111 != 0 && imageFilesPresent(filepath.Join(root, dir, "libggml-hip.so"))
	}
	return map[string]bool{"supported": ok, "text": ready("text", "llama-server"), "image": ready("image", "sd-cli")}
}

func (s *Server) handleROCm(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, 200, s.rocmCapabilities())
}

type imageProfile struct {
	ID                              string `json:"id"`
	Name                            string `json:"name"`
	Engine                          string `json:"engine"`
	Steps                           int    `json:"steps"`
	FixedSteps                      bool   `json:"fixed_steps"`
	Available                       bool   `json:"available"`
	Description                     string `json:"description"`
	executable, model, encoder, vae string
}

func (s *Server) imageProfiles() []imageProfile {
	root := filepath.Join(filepath.Dir(s.agentConfigPath), "image-runtime")
	cli := "sd-cli"
	if runtime.GOOS == "windows" {
		cli += ".exe"
	}
	var profiles []imageProfile
	rocm := s.settings.Get().ROCmImage
	caps := s.rocmCapabilities()
	for _, m := range []struct{ id, name, model, encoder, vae, swift string }{
		{"qwen-image-2.1-turbo", "Qwen-Image 2.1 Turbo", "qwen-image-2.1-turbo-Q4_K_M.gguf", "Qwen3-VL-8B-Instruct-UD-Q4_K_XL.gguf", "qwen_image_2.1_vae_bf16.safetensors", "Image21CLI"},
		{"z-image-turbo", "Z-Image Turbo", "z_image_turbo-Q4_K.gguf", "Qwen3-4B-Q4_K_M.gguf", "ae.safetensors", "ZImageCLI"},
	} {
		dir := filepath.Join(root, "models", m.id)
		p := imageProfile{ID: m.id, Name: m.name, Engine: "vulkan", Steps: 8, FixedSteps: m.swift == "Image21CLI",
			Description: "Vulkan · Flash Attention · Euler · CFG 1",
			executable:  filepath.Join(root, "vulkan", cli), model: filepath.Join(dir, m.model), encoder: filepath.Join(dir, m.encoder), vae: filepath.Join(dir, m.vae)}
		if rocm {
			p.Engine = "rocm"
			p.executable = filepath.Join(filepath.Dir(s.agentConfigPath), "rocm-runtime", "image", cli)
			p.Description = "ROCm · Flash Attention · Euler · CFG 1"
		}
		p.Available = (!rocm || caps["image"]) && imageFilesPresent(p.executable, p.model, p.encoder, p.vae)
		profiles = append(profiles, p)
		if runtime.GOOS == "darwin" && runtime.GOARCH == "arm64" {
			checkpoint := filepath.Join(dir, "mlx")
			mp := imageProfile{ID: m.id, Name: m.name, Engine: "mlx", Steps: 8, Description: "MLX · Apple Silicon · 本機權重",
				executable: filepath.Join(root, "mlx", m.swift), model: checkpoint}
			mp.Available = imageFilesPresent(mp.executable, filepath.Join(checkpoint, "model_index.json"))
			profiles = append(profiles, mp)
		}
	}
	return profiles
}

func imageFilesPresent(paths ...string) bool {
	for _, path := range paths {
		stat, err := os.Stat(path)
		if err != nil || !stat.Mode().IsRegular() || stat.Size() == 0 {
			return false
		}
	}
	return true
}

type imageRequest struct {
	Size   string `json:"size"`
	N      int    `json:"n"`
	Format string `json:"response_format"`
	Model  string `json:"model"`
	Engine string `json:"engine"`
	Prompt string `json:"prompt"`
	Width  int    `json:"width"`
	Height int    `json:"height"`
	Steps  int    `json:"steps"`
	Seed   int64  `json:"seed"`
}

func (s *Server) handleImageModels(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"profiles": s.imageProfiles()})
}

func (s *Server) handleGenerateImage(w http.ResponseWriter, r *http.Request) {
	var req imageRequest
	if err := decodeJSONLimit(r, &req, 32768); err != nil {
		writeError(w, 400, err)
		return
	}
	req.Prompt = strings.TrimSpace(req.Prompt)
	if req.N < 0 || req.N > 1 || (req.Format != "" && req.Format != "b64_json") {
		writeError(w, 400, errors.New("每次支援一張 b64_json 圖片"))
		return
	}
	if req.Size != "" {
		width, height, ok := strings.Cut(req.Size, "x")
		var errW, errH error
		req.Width, errW = strconv.Atoi(width)
		req.Height, errH = strconv.Atoi(height)
		if !ok || errW != nil || errH != nil || req.Width <= 0 || req.Height <= 0 {
			writeError(w, 400, errors.New("請指定寬x高，例如 512x512"))
			return
		}
	}
	if req.Width == 0 {
		req.Width = 512
	}
	if req.Height == 0 {
		req.Height = 512
	}
	profiles := s.imageProfiles()
	if req.Engine == "" {
		req.Engine = profiles[0].Engine
		for _, p := range profiles {
			if p.Engine == "mlx" && p.ID == req.Model && p.Available {
				req.Engine = "mlx"
			}
		}
	}
	var selected imageProfile
	for _, p := range profiles {
		if p.ID == req.Model && p.Engine == req.Engine && p.Available {
			selected = p
			break
		}
	}
	if !selected.Available {
		writeError(w, 400, errors.New("此主機尚未安裝所選引擎或模型"))
		return
	}
	if req.Steps == 0 {
		req.Steps = selected.Steps
	}
	if req.Prompt == "" || len(req.Prompt) > 8192 || strings.ContainsRune(req.Prompt, 0) ||
		req.Width < 256 || req.Width > 1024 || req.Width%32 != 0 || req.Height < 256 || req.Height > 1024 || req.Height%32 != 0 ||
		req.Seed < 0 || req.Seed > 2147483647 || req.Steps < 1 || req.Steps > 40 || (selected.FixedSteps && req.Steps != selected.Steps) {
		writeError(w, 400, errors.New("請確認提示詞、圖片尺寸、步數與種子"))
		return
	}
	if !s.imageMu.TryLock() {
		writeError(w, 409, errors.New("目前有其他圖片正在生成，請稍後再試"))
		return
	}
	defer s.imageMu.Unlock()
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Minute)
	defer cancel()
	s.inferenceMu.Lock()
	defer s.inferenceMu.Unlock()
	if ctx.Err() != nil {
		return
	}
	if err := s.llama.BeginImage(ctx); err != nil {
		writeError(w, 409, err)
		return
	}
	defer s.llama.EndImage()
	start := time.Now()
	data, err := s.generateImage(ctx, selected, req)
	if err != nil {
		if ctx.Err() != nil {
			err = ctx.Err()
		}
		writeError(w, 500, fmt.Errorf("生圖失敗：%w", err))
		return
	}
	if r.URL.Path == "/v1/images/generations" {
		writeJSON(w, 200, map[string]any{"created": start.Unix(), "data": []any{map[string]string{"b64_json": base64.StdEncoding.EncodeToString(data)}}})
		return
	}
	writeJSON(w, 200, map[string]any{"png": base64.StdEncoding.EncodeToString(data), "seconds": time.Since(start).Seconds()})
}

func (p imageProfile) generate(ctx context.Context, r imageRequest) ([]byte, error) {
	dir, err := os.MkdirTemp("", "tanpopo-image-*")
	if err != nil {
		return nil, err
	}
	defer os.RemoveAll(dir)
	output := filepath.Join(dir, "result.png")
	args := []string{"--width", strconv.Itoa(r.Width), "--height", strconv.Itoa(r.Height), "--steps", strconv.Itoa(r.Steps), "--seed", strconv.FormatInt(r.Seed, 10), "--output", output}
	if p.Engine != "mlx" {
		prompt := filepath.Join(dir, "prompt.txt")
		if err := os.WriteFile(prompt, []byte(r.Prompt), 0600); err != nil {
			return nil, err
		}
		args = append(args, "--prompt-file", prompt)
		args = append(args, p.diffusionArgs(r.Steps)...)
	} else {
		args = append(args, "--model", p.model)
		if p.ID == "z-image-turbo" {
			args = append(args, "--guidance", "0", "--prompt", r.Prompt)
		} else {
			args = append(args, "--cfg", "1", "--", r.Prompt)
		}
	}
	cmd := exec.CommandContext(ctx, p.executable, args...)
	cmd.Dir = filepath.Dir(p.executable)
	cmd.Env = p.environment()
	if err := cmd.Run(); err != nil {
		return nil, fmt.Errorf("請確認模型權重、GPU 記憶體與引擎相容性（%w）", err)
	}
	f, err := os.Open(output)
	if err != nil {
		return nil, errors.New("引擎未輸出圖片")
	}
	defer f.Close()
	config, err := png.DecodeConfig(f)
	if err != nil || config.Width != r.Width || config.Height != r.Height {
		return nil, errors.New("引擎輸出的圖片格式或尺寸不符")
	}
	return os.ReadFile(output)
}

func (p imageProfile) environment() []string {
	dir := filepath.Dir(p.executable)
	if p.Engine == "rocm" {
		return llamacpp.ROCmEnvironment(filepath.Dir(dir), dir)
	}
	env := append(os.Environ(), "HF_HUB_OFFLINE=1")
	if runtime.GOOS == "linux" {
		env = append(env, "LD_LIBRARY_PATH="+dir+":"+os.Getenv("LD_LIBRARY_PATH"), "GGML_BACKEND_PATH="+filepath.Join(dir, "libggml-vulkan.so"))
	}
	return env
}
func (p imageProfile) diffusionArgs(steps int) []string {
	backend := p.Engine + "0"
	args := []string{"--diffusion-model", p.model, "--llm", p.encoder, "--vae", p.vae,
		"--backend", backend, "--diffusion-fa", "--mmap", "--sampling-method", "euler", "--cfg-scale", "1.0"}
	if steps == 8 {
		args = append(args, "--cache-mode", "easycache", "--cache-option", "threshold=0.35,start=0.2,end=0.85", "--conv-direct", "auto,vae=on")
	}
	if p.FixedSteps {
		args = append(args, "--sigmas", "1.0,0.978453,0.95418,0.926626,0.89508,0.845148,0.704534,0.414568,0.0")
	}
	return args
}
