package config

import (
	"errors"
	"fmt"
	"os"
	"strings"
	"time"
)

const (
	ProviderSimulated = "simulated"
	ProviderAfropay   = "afropay"

	devSecretPrefix = "dev-only"
)

type Config struct {
	Env             string
	Port            string
	DatabaseURL     string
	JWTSecret       string
	AccessTokenTTL  time.Duration
	RefreshTokenTTL time.Duration
	OrderHoldTTL    time.Duration
	PublicWebURL    string
	PublicAPIURL    string
	PaymentProvider string
	AfropayBaseURL  string
	AfropayAPIKey   string
	SeedOnStart     bool
	// RateLimit is off only in tests, which log in many times from one address.
	RateLimit bool
}

func (c Config) IsProduction() bool { return c.Env == "production" }

// PaymentMode is "simulated", "sandbox" (AfroPay's test gateway) or "live" (real money).
func (c Config) PaymentMode() string {
	switch {
	case c.PaymentProvider == ProviderSimulated:
		return "simulated"
	case strings.Contains(c.AfropayBaseURL, "sandbox"):
		return "sandbox"
	default:
		return "live"
	}
}

// ShowTestPhones is true while payments are simulated, and in development on the sandbox.
// It is never true on a live gateway, where the prepared numbers mean nothing.
func (c Config) ShowTestPhones() bool {
	mode := c.PaymentMode()
	return mode == "simulated" || (mode == "sandbox" && !c.IsProduction())
}

// WebhookIsLocal reports that the gateway cannot reach this machine to confirm payments.
func (c Config) WebhookIsLocal() bool {
	return strings.Contains(c.PublicAPIURL, "//localhost") || strings.Contains(c.PublicAPIURL, "//127.0.0.1")
}

func Load() (Config, error) {
	var errs []error
	duration := func(key, fallback string) time.Duration {
		d, err := time.ParseDuration(get(key, fallback))
		if err != nil || d <= 0 {
			errs = append(errs, fmt.Errorf("%s must be a positive duration such as 15m", key))
		}
		return d
	}
	cfg := Config{
		Env:             get("APP_ENV", "development"),
		Port:            get("API_PORT", "8080"),
		DatabaseURL:     get("DATABASE_URL", ""),
		JWTSecret:       get("JWT_SECRET", ""),
		AccessTokenTTL:  duration("ACCESS_TOKEN_TTL", "15m"),
		RefreshTokenTTL: duration("REFRESH_TOKEN_TTL", "168h"),
		OrderHoldTTL:    duration("ORDER_HOLD_TTL", "15m"),
		PublicWebURL:    strings.TrimRight(get("PUBLIC_WEB_URL", "http://localhost:3000"), "/"),
		PublicAPIURL:    strings.TrimRight(get("PUBLIC_API_URL", "http://localhost:3000"), "/"),
		PaymentProvider: get("PAYMENT_PROVIDER", ProviderSimulated),
		AfropayBaseURL:  strings.TrimRight(get("AFROPAY_BASE_URL", "https://paybridge.sandbox.afropays.co"), "/"),
		AfropayAPIKey:   get("AFROPAY_API_KEY", ""),
		SeedOnStart:     get("SEED_ON_START", "false") == "true",
		RateLimit:       true,
	}
	if cfg.DatabaseURL == "" {
		errs = append(errs, errors.New("DATABASE_URL is required"))
	}
	if len(cfg.JWTSecret) < 32 {
		errs = append(errs, errors.New("JWT_SECRET must be at least 32 bytes"))
	}
	switch cfg.PaymentProvider {
	case ProviderSimulated:
	case ProviderAfropay:
		if cfg.AfropayAPIKey == "" {
			errs = append(errs, errors.New("AFROPAY_API_KEY is required when PAYMENT_PROVIDER=afropay"))
		}
	default:
		errs = append(errs, errors.New("PAYMENT_PROVIDER must be simulated or afropay"))
	}
	if cfg.IsProduction() {
		if strings.HasPrefix(cfg.JWTSecret, devSecretPrefix) {
			errs = append(errs, errors.New("JWT_SECRET still has the development value"))
		}
		if cfg.SeedOnStart {
			errs = append(errs, errors.New("SEED_ON_START must be false in production: the seed has public passwords"))
		}
	}
	return cfg, errors.Join(errs...)
}

func get(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}
