package main

import (
	"context"
	"log/slog"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"wikimemory/internal/claims"
	"wikimemory/internal/config"
	"wikimemory/internal/ingest"
	"wikimemory/internal/store/postgres"
)

func main() {
	cfg, err := config.LoadWorker()
	if err != nil {
		slog.Error("加载 Worker 配置失败", "error", err)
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

	processor := ingest.NewProcessor(
		postgres.New(pool),
		cfg.DataDir,
		cfg.WorkerID,
		cfg.PollInterval,
		cfg.MaxAttempts,
		claims.NewFakeExtractor(),
		slog.Default(),
	)

	slog.Info("Worker 已启动", "worker_id", cfg.WorkerID)
	if err := processor.Run(ctx); err != nil {
		slog.Error("Worker 运行失败", "error", err)
		os.Exit(1)
	}
	slog.Info("Worker 正在关闭")
}
