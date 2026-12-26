// Package middleware holds request plumbing and the access guards.
package middleware

import (
	"context"
	"log/slog"
	"net/http"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"golang.org/x/time/rate"

	"ticker/internal/platform/httpx"
	"ticker/internal/user"
)

const userKey = "current_user"

func RequestID() gin.HandlerFunc {
	return func(c *gin.Context) {
		id := uuid.NewString()
		c.Set("request_id", id)
		c.Header("X-Request-ID", id)
		c.Next()
	}
}

// AccessLog records the route pattern, not the raw URL, so webhook tokens never reach the logs.
func AccessLog() gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		c.Next()
		slog.InfoContext(c, "request",
			"method", c.Request.Method, "route", c.FullPath(), "status", c.Writer.Status(),
			"ms", time.Since(start).Milliseconds(), "request_id", c.GetString("request_id"))
	}
}

func Recovery() gin.HandlerFunc {
	return gin.CustomRecoveryWithWriter(nil, func(c *gin.Context, v any) {
		slog.ErrorContext(c, "panic", "value", v, "route", c.FullPath(), "request_id", c.GetString("request_id"))
		httpx.Fail(c, httpx.NewError(http.StatusInternalServerError, "INTERNAL", "Something went wrong. Please try again."))
	})
}

func SecurityHeaders() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("X-Content-Type-Options", "nosniff")
		c.Header("Cache-Control", "no-store")
		c.Next()
	}
}

func BodyLimit(n int64) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, n)
		c.Next()
	}
}

type Authenticator interface {
	Authenticate(ctx context.Context, accessToken string) (user.User, error)
}

func RequireAuth(a Authenticator) gin.HandlerFunc {
	return func(c *gin.Context) {
		token, ok := strings.CutPrefix(c.GetHeader("Authorization"), "Bearer ")
		if !ok {
			httpx.Fail(c, httpx.Unauthorized("UNAUTHENTICATED", "Please log in."))
			return
		}
		u, err := a.Authenticate(c, token)
		if err != nil {
			httpx.Fail(c, err)
			return
		}
		c.Set(userKey, u)
		c.Next()
	}
}

// RequireRole must run after RequireAuth.
func RequireRole(roles ...user.Role) gin.HandlerFunc {
	return func(c *gin.Context) {
		if !slices.Contains(roles, CurrentUser(c).Role) {
			httpx.Fail(c, httpx.Forbidden("Your account cannot do this."))
			return
		}
		c.Next()
	}
}

func CurrentUser(c *gin.Context) user.User {
	u, _ := c.MustGet(userKey).(user.User)
	return u
}

// RateLimit allows a burst per client address, then refills slowly. It is per process;
// the README lists a shared (Redis) limiter as a production step.
func RateLimit(enabled bool, every time.Duration, burst int) gin.HandlerFunc {
	if !enabled {
		return func(c *gin.Context) { c.Next() }
	}
	type client struct {
		limiter *rate.Limiter
		seen    time.Time
	}
	var mu sync.Mutex
	clients := map[string]*client{}
	allow := func(ip string) bool {
		mu.Lock()
		defer mu.Unlock()
		now := time.Now()
		if len(clients) > 10_000 {
			for k, v := range clients {
				if now.Sub(v.seen) > 10*time.Minute {
					delete(clients, k)
				}
			}
		}
		cl, ok := clients[ip]
		if !ok {
			cl = &client{limiter: rate.NewLimiter(rate.Every(every), burst)}
			clients[ip] = cl
		}
		cl.seen = now
		return cl.limiter.Allow()
	}
	return func(c *gin.Context) {
		if !allow(c.ClientIP()) {
			c.Header("Retry-After", "10")
			httpx.Fail(c, httpx.NewError(http.StatusTooManyRequests, "RATE_LIMITED", "Too many attempts. Wait a moment and try again."))
			return
		}
		c.Next()
	}
}
