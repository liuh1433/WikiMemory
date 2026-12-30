package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
)

const (
	defaultHTTPAddr         = ":8080"
	defaultDataDir          = "./data"
	defaultMaxUploadBytes   = int64(20 << 20)
	defaultWorkerPoll       = time.Second
	defaultWorkerMaxRetries = 3
)

// APIConfig 保存 HTTP API 进程的运行配置。
type APIConfig struct {
	HTTPAddr       string
	DatabaseURL    string
	DataDir        string
	APIKey         string
	MaxUploadBytes int64
}

// WorkerConfig 保存摄入 Worker 的运行配置。
type WorkerConfig struct {
	DatabaseURL  string
	DataDir      string
	WorkerID     string
	PollInterval time.Duration
	MaxAttempts  int
}

// LoadAPI 从环境变量读取 API 配置。
func LoadAPI() (APIConfig, error) {
	cfg := APIConfig{
		HTTPAddr:       envOrDefault("WIKIMEMORY_HTTP_ADDR", defaultHTTPAddr),
		DatabaseURL:    os.Getenv("WIKIMEMORY_DATABASE_URL"),
		DataDir:        envOrDefault("WIKIMEMORY_DATA_DIR", defaultDataDir),
		APIKey:         os.Getenv("WIKIMEMORY_API_KEY"),
		MaxUploadBytes: defaultMaxUploadBytes,
	}

	if strings.TrimSpace(cfg.DatabaseURL) == "" {
		return APIConfig{}, fmt.Errorf("WIKIMEMORY_DATABASE_URL 不能为空")
	}

	if raw := os.Getenv("WIKIMEMORY_MAX_UPLOAD_BYTES"); raw != "" {
		value, err := strconv.ParseInt(raw, 10, 64)
		if err != nil || value <= 0 {
			return APIConfig{}, fmt.Errorf("WIKIMEMORY_MAX_UPLOAD_BYTES 必须是正整数")
		}
		cfg.MaxUploadBytes = value
	}

	return cfg, nil
}

// LoadWorker 从环境变量读取 Worker 配置。
func LoadWorker() (WorkerConfig, error) {
	cfg := WorkerConfig{
		DatabaseURL:  os.Getenv("WIKIMEMORY_DATABASE_URL"),
		DataDir:      envOrDefault("WIKIMEMORY_DATA_DIR", defaultDataDir),
		WorkerID:     os.Getenv("WIKIMEMORY_WORKER_ID"),
		PollInterval: defaultWorkerPoll,
		MaxAttempts:  defaultWorkerMaxRetries,
	}

	if strings.TrimSpace(cfg.DatabaseURL) == "" {
		return WorkerConfig{}, fmt.Errorf("WIKIMEMORY_DATABASE_URL 不能为空")
	}

	if cfg.WorkerID == "" {
		hostname, err := os.Hostname()
		if err != nil || hostname == "" {
			hostname = "worker"
		}
		cfg.WorkerID = fmt.Sprintf("%s-%d", hostname, os.Getpid())
	}

	if raw := os.Getenv("WIKIMEMORY_WORKER_POLL_INTERVAL"); raw != "" {
		value, err := time.ParseDuration(raw)
		if err != nil || value <= 0 {
			return WorkerConfig{}, fmt.Errorf("WIKIMEMORY_WORKER_POLL_INTERVAL 必须是正时间间隔")
		}
		cfg.PollInterval = value
	}

	if raw := os.Getenv("WIKIMEMORY_WORKER_MAX_ATTEMPTS"); raw != "" {
		value, err := strconv.Atoi(raw)
		if err != nil || value <= 0 {
			return WorkerConfig{}, fmt.Errorf("WIKIMEMORY_WORKER_MAX_ATTEMPTS 必须是正整数")
		}
		cfg.MaxAttempts = value
	}

	return cfg, nil
}

func envOrDefault(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
