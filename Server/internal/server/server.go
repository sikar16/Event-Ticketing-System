// Package server wires every module into one HTTP handler.
package server

import (
	"context"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"

	"ticker/internal/auth"
	"ticker/internal/category"
	"ticker/internal/checkin"
	"ticker/internal/config"
	"ticker/internal/event"
	"ticker/internal/middleware"
	"ticker/internal/order"
	"ticker/internal/payment"
	"ticker/internal/payment/afropay"
	"ticker/internal/payment/simulated"
	"ticker/internal/platform/httpx"
	"ticker/internal/stats"
	"ticker/internal/ticket"
	"ticker/internal/user"
)

type Server struct {
	Handler http.Handler
	Orders  *order.Service
}

func New(cfg config.Config, pool *pgxpool.Pool) (*Server, error) {
	httpx.UseJSONFieldNames()

	signer := afropay.NewSigner(cfg.JWTSecret)
	var provider payment.Provider = simulated.New(cfg.PublicWebURL)
	if cfg.PaymentProvider == config.ProviderAfropay {
		provider = afropay.New(cfg.AfropayBaseURL, cfg.AfropayAPIKey, cfg.PublicWebURL, cfg.PublicAPIURL, signer)
	}

	authSvc := auth.NewService(pool, auth.NewTokens(cfg.JWTSecret, cfg.AccessTokenTTL), cfg.RefreshTokenTTL)
	orderSvc := order.NewService(pool, provider, cfg.OrderHoldTTL)
	events := event.NewHandler(event.NewService(pool))
	orders := order.NewHandler(orderSvc)
	tickets := ticket.NewHandler(pool)
	categories := category.NewHandler(pool)

	r := gin.New()
	r.ContextWithFallback = true // handlers pass *gin.Context as a context.Context
	// Only the reverse proxy on a private network may set X-Forwarded-For.
	if err := r.SetTrustedProxies([]string{"127.0.0.1", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"}); err != nil {
		return nil, err
	}
	r.Use(middleware.RequestID(), middleware.AccessLog(), middleware.Recovery(), middleware.SecurityHeaders(), middleware.BodyLimit(1<<20))
	r.NoRoute(func(c *gin.Context) { httpx.Fail(c, httpx.NotFound("This address")) })

	r.GET("/api/healthz", func(c *gin.Context) { httpx.OK(c, gin.H{"status": "ok"}) })
	r.GET("/api/readyz", func(c *gin.Context) {
		ctx, cancel := context.WithTimeout(c, 2*time.Second)
		defer cancel()
		if err := pool.Ping(ctx); err != nil {
			httpx.Fail(c, httpx.NewError(http.StatusServiceUnavailable, "NOT_READY", "The database is not reachable."))
			return
		}
		httpx.OK(c, gin.H{"status": "ready"})
	})

	api := r.Group("/api/v1")
	testPhones := []payment.TestPhone{}
	if cfg.ShowTestPhones() {
		testPhones = payment.TestPhones
	}
	// What the client must know before anyone logs in. Nothing here is secret.
	api.GET("/config", func(c *gin.Context) {
		httpx.OK(c, gin.H{"payment_mode": cfg.PaymentMode(), "phone_required": provider.RequiresPhone(), "test_phones": testPhones})
	})
	requireAuth := middleware.RequireAuth(authSvc)

	auth.NewHandler(authSvc, cfg.IsProduction(), cfg.RefreshTokenTTL).
		Routes(api, requireAuth, middleware.RateLimit(cfg.RateLimit, 3*time.Second, 20))
	events.PublicRoutes(api)
	categories.PublicRoutes(api)

	attendee := api.Group("", requireAuth, middleware.RequireRole(user.RoleAttendee))
	orders.AttendeeRoutes(attendee)
	tickets.AttendeeRoutes(attendee)
	if cfg.PaymentProvider == config.ProviderAfropay {
		afropay.NewHandler(signer, orderSvc).Routes(api)
	} else {
		orders.SimulatedRoutes(attendee)
	}

	organizer := api.Group("/organizer", requireAuth, middleware.RequireRole(user.RoleOrganizer))
	events.OrganizerRoutes(organizer)
	categories.OrganizerRoutes(organizer)
	orders.OrganizerRoutes(organizer)
	tickets.OrganizerRoutes(organizer)
	stats.NewHandler(pool).OrganizerRoutes(organizer)

	door := middleware.RequireRole(user.RoleStaff, user.RoleOrganizer)
	events.DoorRoutes(api.Group("/staff", requireAuth, door))
	checkin.NewHandler(checkin.NewService(pool)).Routes(api.Group("/checkin", requireAuth, door))

	return &Server{Handler: r, Orders: orderSvc}, nil
}
