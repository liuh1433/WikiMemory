package main

import (
	"context"
	"log/slog"
	"os"
	"os/signal"
	"syscall"
)

// The worker is intentionally a no-op in M0. Job polling starts once the
// PostgreSQL-backed job store is available.
func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	slog.Info("worker started; job loop not enabled in M0")
	<-ctx.Done()
	slog.Info("worker shutting down")
}
