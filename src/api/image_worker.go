package api

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"image/png"
	"io"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"time"
)

// 常駐程序僅在權限 0700 的暫存目錄監聽 Unix socket，不另開網路埠。
type imageWorker struct {
	profile imageProfile
	dir     string
	cmd     *exec.Cmd
	done    chan struct{}
}

func (w *imageWorker) close() {
	if w == nil {
		return
	}
	_ = w.cmd.Process.Kill()
	<-w.done
	os.RemoveAll(w.dir)
}

func (s *Server) stopImageWorker() {
	s.workerMu.Lock()
	defer s.workerMu.Unlock()
	s.worker.close()
	s.worker = nil
}

func (s *Server) generateImage(ctx context.Context, p imageProfile, r imageRequest) ([]byte, error) {
	s.workerMu.Lock()
	defer s.workerMu.Unlock()
	bin := filepath.Join(filepath.Dir(p.executable), "sd-server")
	useServer := runtime.GOOS == "linux" && p.Engine != "mlx" && r.Steps == 8 && !strings.Contains(r.Prompt, "<") && imageFilesPresent(bin)
	if w := s.worker; w != nil {
		select {
		case <-w.done:
			w.close()
			s.worker = nil
		default:
			if !useServer || w.profile != p {
				w.close()
				s.worker = nil
			}
		}
	}
	if !useServer {
		return p.generate(ctx, r)
	}
	if s.worker == nil {
		dir, err := os.MkdirTemp("", "tanpopo-sd-*")
		if err != nil {
			return nil, err
		}
		args := []string{"--listen-ip", filepath.Join(dir, "sd.sock"), "--steps", strconv.Itoa(r.Steps)}
		cmd := exec.CommandContext(s.ctx, bin, append(args, p.diffusionArgs(r.Steps)...)...)
		cmd.Dir = dir
		cmd.Env = p.environment()
		if err := cmd.Start(); err != nil {
			os.RemoveAll(dir)
			return nil, err
		}
		w := &imageWorker{p, dir, cmd, make(chan struct{})}
		go func() { _ = cmd.Wait(); close(w.done) }()
		s.worker = w
	}
	data, err := s.worker.render(ctx, r)
	if err != nil {
		s.worker.close()
		s.worker = nil
	}
	return data, err
}

func (w *imageWorker) render(ctx context.Context, r imageRequest) ([]byte, error) {
	transport := &http.Transport{DisableKeepAlives: true, DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
		var d net.Dialer
		deadline := time.NewTimer(90 * time.Second)
		defer deadline.Stop()
		for {
			c, err := d.DialContext(ctx, "unix", filepath.Join(w.dir, "sd.sock"))
			if err == nil {
				return c, nil
			}
			select {
			case <-ctx.Done():
				return nil, ctx.Err()
			case <-deadline.C:
				return nil, errors.New("生圖引擎啟動逾時")
			case <-w.done:
				return nil, errors.New("生圖引擎提前結束，請檢查裝置與模型")
			case <-time.After(50 * time.Millisecond):
			}
		}
	}}
	defer transport.CloseIdleConnections()
	body, err := json.Marshal(map[string]any{"prompt": r.Prompt, "width": r.Width, "height": r.Height, "steps": r.Steps, "seed": r.Seed, "batch_size": 1, "cfg_scale": 1, "sampler_name": "Euler"})
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "http://localhost/sdapi/v1/txt2img", bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := transport.RoundTrip(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	var result struct {
		Images [][]byte `json:"images"`
	}
	if res.StatusCode != 200 || json.NewDecoder(io.LimitReader(res.Body, 16<<20)).Decode(&result) != nil || len(result.Images) != 1 {
		return nil, errors.New("生圖引擎未回傳單張圖片")
	}
	data := result.Images[0]
	cfg, err := png.DecodeConfig(bytes.NewReader(data))
	if err != nil || cfg.Width != r.Width || cfg.Height != r.Height {
		return nil, errors.New("引擎輸出的圖片格式或尺寸不符")
	}
	return data, nil
}
