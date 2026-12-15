package api

import (
	"context"
	"errors"
	"net"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

// 啟用生圖套件的站台由 Tanpopo 持有公開埠，文字引擎僅在本機接收轉送。
func (s *Server) StartInferenceGateway() error {
	root := filepath.Join(filepath.Dir(s.agentConfigPath), "image-runtime")
	rocmRoot := filepath.Join(filepath.Dir(s.agentConfigPath), "rocm-runtime")
	s.llama.ConfigureAccelerators(rocmRoot, s.stopImageWorker)
	if _, err := os.Stat(root); os.IsNotExist(err) && !imageFilesPresent(filepath.Join(rocmRoot, "text", "llama-server")) {
		return nil
	} else if err != nil && !os.IsNotExist(err) {
		return err
	}
	settings := s.settings.Get()
	host, port := settings.ServerHost, settings.ServerPort
	status := s.llama.Status()
	if status.DesiredRunning || status.Suspended {
		command, err := s.startupCommands.Get(status.StartupCommandID)
		if err != nil {
			return err
		}
		host, port = command.ServerHost, command.ServerPort
	}
	public, err := net.Listen("tcp", net.JoinHostPort(host, strconv.Itoa(port)))
	if err != nil {
		return err
	}
	local, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		public.Close()
		return err
	}
	target := &url.URL{Scheme: "http", Host: local.Addr().String()}
	s.llama.SetInferenceEndpoint(host, port, local.Addr().(*net.TCPAddr).Port)
	local.Close()
	proxy := httputil.NewSingleHostReverseProxy(target)
	proxy.FlushInterval = -1
	s.gateway = &http.Server{Handler: s.inferenceHandler(proxy), ReadHeaderTimeout: 10 * time.Second, IdleTimeout: 60 * time.Second,
		BaseContext: func(net.Listener) context.Context { return s.ctx }}
	go func() { _ = s.gateway.Serve(public) }()
	return nil
}

func (s *Server) inferenceHandler(proxy http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !s.accessControl.AllowsRemote(r.RemoteAddr) {
			writeError(w, 403, errors.New("此來源未獲允許"))
			return
		}
		key := r.Header.Get("X-OpenLoader-Key")
		if auth := r.Header.Get("Authorization"); len(auth) > 7 && strings.EqualFold(auth[:7], "Bearer ") {
			key = auth[7:]
		}
		if !s.accessControl.AuthorizeKey(key) {
			writeError(w, 401, errors.New("需要有效的模型 API 金鑰"))
			return
		}
		if r.Method == "POST" && r.URL.Path == "/v1/images/generations" {
			s.handleGenerateImage(w, r)
			return
		}
		s.inferenceMu.RLock()
		defer s.inferenceMu.RUnlock()
		if r.Context().Err() != nil {
			return
		}
		status := s.llama.Status()
		// 啟動期間子程序可能尚未綁定回環埠，模型清單可直接取自管理器。
		if r.Method == http.MethodGet && (status.Suspended || (status.Running && !status.Ready)) {
			switch r.URL.Path {
			case "/health":
				if status.Suspended {
					writeJSON(w, 200, map[string]string{"status": "ok", "runtime": "idle"})
				} else {
					writeJSON(w, 503, map[string]string{"status": "loading"})
				}
				return
			case "/v1/models", "/models":
				writeJSON(w, 200, map[string]any{"object": "list", "data": []any{map[string]string{"id": filepath.Base(status.Model), "object": "model"}}})
				return
			}
		}
		if r.Method == "POST" && textGenerationPath(r.URL.Path) {
			if err := s.ensureTextReady(r.Context()); err != nil {
				writeError(w, 503, err)
				return
			}
		} else if !status.Running {
			writeError(w, 503, errors.New("文字模型尚未載入"))
			return
		}
		proxy.ServeHTTP(w, r)
	})
}

func textGenerationPath(path string) bool {
	switch path {
	case "/v1/chat/completions", "/chat/completions", "/v1/completions", "/completion", "/completions", "/v1/responses", "/v1/messages", "/infill", "/v1/embeddings", "/embeddings", "/embedding":
		return true
	}
	return false
}

func (s *Server) ensureTextReady(ctx context.Context) error {
	s.resumeMu.Lock()
	defer s.resumeMu.Unlock()
	if err := ctx.Err(); err != nil {
		return err
	}
	if s.llama.Status().Suspended {
		if err := s.llama.ResumeText(s.startupCommands.Get); err != nil {
			return err
		}
	}
	ctx, cancel := context.WithTimeout(ctx, 3*time.Minute)
	defer cancel()
	for {
		status := s.llama.Status()
		if !status.Running {
			return errors.New("文字模型未啟動")
		}
		if status.Ready {
			return nil
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(150 * time.Millisecond):
		}
	}
}
