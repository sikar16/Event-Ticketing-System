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

	"github.com/gin-gonic/gin"

	"ticker/internal/config"
	"ticker/internal/platform/database"
	"ticker/internal/seed"
	"ticker/internal/server"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	if err := run(); err != nil {
		slog.Error("stopped", "error", err)
		os.Exit(1)
	}
}

func run() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	cfg, err := config.Load()
	if err != nil {
		return err
	}
	if err := database.Migrate(cfg.DatabaseURL); err != nil {
		return err
	}
	pool, err := database.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()
	if cfg.SeedOnStart {
		if err := seed.Run(ctx, pool); err != nil {
			return err
		}
	}
	gin.SetMode(gin.ReleaseMode)
	app, err := server.New(cfg, pool)
	if err != nil {
		return err
	}
	go app.Orders.RunSweeper(ctx, 30*time.Second)

	srv := &http.Server{
		Addr: ":" + cfg.Port, Handler: app.Handler,
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second,
		WriteTimeout: 30 * time.Second, IdleTimeout: 60 * time.Second,
	}
	if cfg.PaymentProvider == config.ProviderAfropay && cfg.WebhookIsLocal() {
		slog.Warn("AfroPay cannot reach PUBLIC_API_URL, so payments will stay pending: use a public tunnel address", "public_api_url", cfg.PublicAPIURL)
	}
	failed := make(chan error, 1)
	go func() { failed <- srv.ListenAndServe() }()
	slog.Info("listening", "port", cfg.Port, "payment_provider", cfg.PaymentProvider)

	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
	}
	slog.Info("shutting down")
	shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdown); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}
