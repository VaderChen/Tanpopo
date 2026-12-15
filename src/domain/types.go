package domain

import "time"

const (
	RuntimeLlamaServer      = "llama-server"
	RuntimeMLXServer        = "mlx-server"
	RuntimeVariantAMDVulkan = "amd-vulkan"

	// Mode 1：K-quant super-block 沿用來源 4-bit block，速度約 +36%，為預設。
	// Mode 2：低位元來源重新量化為 INT8／group 64，保守路徑。
	FastGGUFStrategyMode1 = "mode1"
	FastGGUFStrategyMode2 = "mode2"
	// Mode 3：一律重新量化為 INT4／group 32，頻寬最低。
	FastGGUFStrategyMode3 = "mode3"

	// 舊設定值：default 對應保守路徑；beta1／beta2 都併入 Mode 1。
	FastGGUFStrategyLegacyDefault = "default"
	FastGGUFStrategyLegacyBeta1   = "beta1"
	FastGGUFStrategyLegacyBeta2   = "beta2"

	KVCacheQuantizationNone = ""
	KVCacheQuantizationQ8   = "q8"
	KVCacheQuantizationQ4   = "q4"

	ModelPreparationLoading       = "loading"
	ModelPreparationCheckingCache = "checking_cache"
	ModelPreparationConverting    = "converting"
	ModelPreparationSavingCache   = "saving_cache"
	ModelPreparationLoadingCache  = "loading_cache"
	ModelPreparationDirectLoading = "direct_loading"
)

// IsAMDRuntimeVariant 共用版本識別，避免設定、還原與啟動各自維護不同白名單。
func IsAMDRuntimeVariant(variant string) bool {
	return variant == RuntimeVariantAMDVulkan
}

// AgentConfig 是服務啟動階段使用的設定；變更後需重新啟動服務。
type AgentConfig struct {
	ServiceName           string `json:"service_name"`
	HTTPHost              string `json:"http_host"`
	HTTPPort              int    `json:"http_port"`
	WebPath               string `json:"web_path"`
	SettingsPath          string `json:"settings_path"`
	StartupCommandsPath   string `json:"startup_commands_path"`
	AccessControlPath     string `json:"access_control_path"`
	RuntimeStatePath      string `json:"runtime_state_path"`
	DefaultAccount        string `json:"default_account"`
	DefaultPassword       string `json:"default_pwd"`
	DisableAuthentication bool   `json:"disable_authentication"`
	SessionHours          int    `json:"session_hours"`
}

// Settings 是管理畫面可即時保存的模型目錄與 Hugging Face 設定。
type Settings struct {
	ModelDirectory          string                   `json:"model_directory"`
	MLXModelDirectory       string                   `json:"mlx_model_directory"`
	ROCmText                bool                     `json:"rocm_text"`
	ROCmImage               bool                     `json:"rocm_image"`
	ResidentMode            bool                     `json:"resident_mode"`
	DefaultFastGGUFEnabled  bool                     `json:"default_fast_gguf_enabled"`
	DefaultFastGGUFStrategy string                   `json:"default_fast_gguf_strategy"`
	DefaultKVCacheEnabled   bool                     `json:"default_kv_cache_quantization_enabled"`
	DefaultMMapEnabled      bool                     `json:"default_mmap_enabled"`
	DefaultDFlashEnabled    bool                     `json:"default_dflash_enabled"`
	RemoveOriginalGGUF      bool                     `json:"remove_original_gguf_after_conversion"`
	AutoCalibrationEnabled  bool                     `json:"auto_performance_calibration_enabled"`
	MemoryProtectionEnabled bool                     `json:"memory_pressure_protection_enabled"`
	UILanguage              string                   `json:"ui_language"`
	UITheme                 string                   `json:"ui_theme"`
	HuggingFaceEndpoint     string                   `json:"huggingface_endpoint"`
	HuggingFaceToken        string                   `json:"huggingface_token,omitempty"`
	DefaultRevision         string                   `json:"default_revision"`
	ServerHost              string                   `json:"server_host"`
	ServerPort              int                      `json:"server_port"`
	ContextSize             int                      `json:"context_size"`
	GPULayers               int                      `json:"gpu_layers"`
	Threads                 int                      `json:"threads"`
	ExtraArgs               []string                 `json:"extra_args"`
	DownloadFavorites       []DownloadFavorite       `json:"download_favorites,omitempty"`
	PerformanceCalibrations []PerformanceCalibration `json:"performance_calibrations,omitempty"`
}

type DownloadFavorite struct {
	Runtime    string `json:"runtime"`
	Repository string `json:"repository"`
	Revision   string `json:"revision"`
}

// PerformanceTuning 是校準後可安全套用於 Runtime 的受管效能參數。
// 0 代表沿用啟動參數或 Runtime 預設值。
type PerformanceTuning struct {
	Threads         int `json:"threads,omitempty"`
	BatchSize       int `json:"batch_size,omitempty"`
	UBatchSize      int `json:"ubatch_size,omitempty"`
	PrefillStepSize int `json:"prefill_step_size,omitempty"`
}

// PerformanceCalibration 依硬體、Runtime、模型及啟動參數保存一次校準結果。
// Key 由後端產生，避免不同硬體或啟動參數誤用同一份結果。
type PerformanceCalibration struct {
	Key                       string            `json:"key"`
	HardwareFingerprint       string            `json:"hardware_fingerprint"`
	Runtime                   string            `json:"runtime"`
	Model                     string            `json:"model"`
	StartupCommandID          string            `json:"startup_command_id"`
	StartupCommandFingerprint string            `json:"startup_command_fingerprint"`
	Tuning                    PerformanceTuning `json:"tuning"`
	AverageTokensPerSecond    float64           `json:"average_tokens_per_second"`
	MedianTokensPerSecond     float64           `json:"median_tokens_per_second"`
	Runs                      []float64         `json:"runs"`
	UpdatedAt                 time.Time         `json:"updated_at"`
}

// PublicSettings 排除 Hugging Face Token 明文，僅回傳是否已設定。
type PublicSettings struct {
	ModelDirectory          string             `json:"model_directory"`
	MLXModelDirectory       string             `json:"mlx_model_directory"`
	ROCmText                bool               `json:"rocm_text"`
	ROCmImage               bool               `json:"rocm_image"`
	ResidentMode            bool               `json:"resident_mode"`
	DefaultFastGGUFEnabled  bool               `json:"default_fast_gguf_enabled"`
	DefaultFastGGUFStrategy string             `json:"default_fast_gguf_strategy"`
	DefaultKVCacheEnabled   bool               `json:"default_kv_cache_quantization_enabled"`
	DefaultMMapEnabled      bool               `json:"default_mmap_enabled"`
	DefaultDFlashEnabled    bool               `json:"default_dflash_enabled"`
	RemoveOriginalGGUF      bool               `json:"remove_original_gguf_after_conversion"`
	AutoCalibrationEnabled  bool               `json:"auto_performance_calibration_enabled"`
	MemoryProtectionEnabled bool               `json:"memory_pressure_protection_enabled"`
	UILanguage              string             `json:"ui_language"`
	UITheme                 string             `json:"ui_theme"`
	HuggingFaceEndpoint     string             `json:"huggingface_endpoint"`
	HuggingFaceTokenSet     bool               `json:"huggingface_token_set"`
	DefaultRevision         string             `json:"default_revision"`
	DownloadFavorites       []DownloadFavorite `json:"download_favorites"`
}

type ModelFile struct {
	Path                 string    `json:"path"`
	Format               string    `json:"format,omitempty"`
	Size                 int64     `json:"size"`
	ModifiedAt           time.Time `json:"modified_at"`
	Architecture         string    `json:"architecture,omitempty"`
	RuntimeUntested      bool      `json:"runtime_untested,omitempty"`
	DFlashSupported      bool      `json:"dflash_supported"`
	DFlashDraft          bool      `json:"dflash_draft"`
	DFlashPairKey        string    `json:"dflash_pair_key,omitempty"`
	DFlashVariant        string    `json:"dflash_variant,omitempty"`
	MTPSupported         bool      `json:"mtp_supported"`
	MTPEmbedded          bool      `json:"mtp_embedded,omitempty"`
	MTPDraft             bool      `json:"mtp_draft"`
	MTPBlockSize         int       `json:"mtp_block_size,omitempty"`
	DraftKind            string    `json:"draft_kind,omitempty"`
	ConversionCached     bool      `json:"conversion_cached,omitempty"`
	FastGGUFFallback     bool      `json:"fast_gguf_fallback,omitempty"`
	ConversionCacheBytes int64     `json:"conversion_cache_bytes,omitempty"`
	ConversionCacheCount int       `json:"conversion_cache_count,omitempty"`
}

type DownloadJob struct {
	ID          string    `json:"id"`
	Runtime     string    `json:"runtime"`
	Repository  string    `json:"repository"`
	Filename    string    `json:"filename"`
	Revision    string    `json:"revision"`
	Destination string    `json:"destination"`
	State       string    `json:"state"`
	BytesDone   int64     `json:"bytes_done"`
	BytesTotal  int64     `json:"bytes_total"`
	Error       string    `json:"error,omitempty"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// StartupCommand 是可重複使用的模型 Runtime 啟動參數組合。
// 實際啟動時才會由後端與選定的 GGUF 或 MLX 模型動態組合命令列。
type StartupCommand struct {
	ClusterGGUFStrategy string    `json:"-"`
	ID                  string    `json:"id"`
	Name                string    `json:"name"`
	Runtime             string    `json:"runtime"`
	RuntimeVariant      string    `json:"runtime_variant,omitempty"`
	DraftModel          string    `json:"draft_model,omitempty"`
	ServerHost          string    `json:"server_host"`
	ServerPort          int       `json:"server_port"`
	ContextSize         int       `json:"context_size"`
	GPULayers           int       `json:"gpu_layers"`
	Threads             int       `json:"threads"`
	MMapReserveGB       int       `json:"mmap_reserve_gb"`
	KVCacheQuantization string    `json:"kv_cache_quantization"`
	ExtraArgs           []string  `json:"extra_args"`
	CreatedAt           time.Time `json:"created_at"`
	UpdatedAt           time.Time `json:"updated_at"`
}

type LlamaStatus struct {
	DistributedRole               string            `json:"distributed_role,omitempty"`
	Running                       bool              `json:"running"`
	Ready                         bool              `json:"ready"`
	Suspended                     bool              `json:"suspended,omitempty"`
	DesiredRunning                bool              `json:"desired_running"`
	Runtime                       string            `json:"runtime"`
	RuntimeVariant                string            `json:"runtime_variant,omitempty"`
	AMDMode                       string            `json:"amd_mode,omitempty"`
	PID                           int               `json:"pid,omitempty"`
	Model                         string            `json:"model,omitempty"`
	MMProj                        string            `json:"mmproj,omitempty"`
	DraftModel                    string            `json:"draft_model,omitempty"`
	DraftKind                     string            `json:"draft_kind,omitempty"`
	DFlashEnabled                 bool              `json:"dflash_enabled"`
	MMapEnabled                   bool              `json:"mmap_enabled"`
	FastGGUF                      bool              `json:"fast_gguf"`
	SkipGGUFConversionCache       bool              `json:"skip_gguf_conversion_cache"`
	ModelPreparation              string            `json:"model_preparation,omitempty"`
	ModelPreparationDone          int64             `json:"model_preparation_completed_bytes,omitempty"`
	ModelPreparationTotal         int64             `json:"model_preparation_total_bytes,omitempty"`
	ModelPreparationPercent       int               `json:"model_preparation_progress_percent,omitempty"`
	ModelPreparationKnown         bool              `json:"model_preparation_progress_determinate"`
	MMapReserveGB                 int               `json:"mmap_reserve_gb"`
	KVCacheQuantization           string            `json:"kv_cache_quantization,omitempty"`
	EffectiveContextSize          int               `json:"effective_context_size,omitempty"`
	MemoryProtectionApplied       bool              `json:"memory_pressure_protection_applied"`
	MemoryProtectionActions       []string          `json:"memory_pressure_protection_actions,omitempty"`
	EstimatedMemoryBytes          uint64            `json:"estimated_memory_bytes,omitempty"`
	AvailableMemoryBytes          uint64            `json:"available_memory_bytes,omitempty"`
	PerformanceCalibrationApplied bool              `json:"performance_calibration_applied"`
	PerformanceTuning             PerformanceTuning `json:"performance_tuning,omitempty"`
	Binary                        string            `json:"binary,omitempty"`
	StartupCommandID              string            `json:"startup_command_id,omitempty"`
	StartupCommandName            string            `json:"startup_command_name,omitempty"`
	URL                           string            `json:"url"`
	StartedAt                     time.Time         `json:"started_at,omitempty"`
	StoppedAt                     time.Time         `json:"stopped_at,omitempty"`
	LastError                     string            `json:"last_error,omitempty"`
}

// ModelConversionPreflight 是 mlx-server 對 GGUF 永久轉換快取的啟動前判斷。
// CacheKey 同時作為使用者確認憑證；來源檔或策略若在確認後改變，啟動端會
// 因 key 不同而要求重新確認，避免未授權的硬碟寫入。
type ModelConversionPreflight struct {
	Applicable          bool   `json:"applicable"`
	RequiresConversion  bool   `json:"requires_conversion"`
	CacheHit            bool   `json:"cache_hit"`
	EstimatedCacheBytes int64  `json:"estimated_cache_bytes"`
	CacheDirectory      string `json:"cache_directory,omitempty"`
	CacheKey            string `json:"cache_key,omitempty"`
	Model               string `json:"model,omitempty"`
}
