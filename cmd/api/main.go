package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"wikimemory/internal/config"
	"wikimemory/internal/httpapi"
	"wikimemory/internal/ingest"
	"wikimemory/internal/store/postgres"
)

func main() {
	cfg, err := config.LoadAPI()
	if err != nil {
		slog.Error("加载 API 配置失败", "error", err)
		os.Exit(1)
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	pool, err := pgxpool.New(ctx, cfg.DatabaseURL)
	if err != nil {
		slog.Error("连接数据库失败", "error", err)
		os.Exit(1)
	}
	defer pool.Close()

	pingCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	err = pool.Ping(pingCtx)
	cancel()
	if err != nil {
		slog.Error("数据库不可用", "error", err)
		os.Exit(1)
	}

	repo := postgres.New(pool)
	service := ingest.NewService(repo, cfg.DataDir, cfg.MaxUploadBytes)

	srv := &http.Server{
		Addr:              cfg.HTTPAddr,
		Handler:           httpapi.NewHandler(httpapi.Deps{Service: service, APIKey: cfg.APIKey, MaxUploadBytes: cfg.MaxUploadBytes}),
		ReadHeaderTimeout: 5 * time.Second,
	}

	if cfg.APIKey == "" {
		slog.Warn("WIKIMEMORY_API_KEY 未配置，/api/v1 接口将返回 503")
	}

	go func() {
		slog.Info("API 已启动", "addr", cfg.HTTPAddr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("API 服务失败", "error", err)
			os.Exit(1)
		}
	}()

	<-ctx.Done()
	slog.Info("API 正在关闭")

	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer shutdownCancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		slog.Error("API 关闭失败", "error", err)
		os.Exit(1)
	}
}
