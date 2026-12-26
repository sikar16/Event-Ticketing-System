package auth

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"ticker/internal/middleware"
	"ticker/internal/platform/httpx"
)

const (
	cookieName = "ticker_refresh"
	cookiePath = "/api/v1/auth"
)

type Handler struct {
	svc          *Service
	secureCookie bool
	refreshTTL   time.Duration
}

func NewHandler(svc *Service, secureCookie bool, refreshTTL time.Duration) *Handler {
	return &Handler{svc: svc, secureCookie: secureCookie, refreshTTL: refreshTTL}
}

func (h *Handler) Routes(api *gin.RouterGroup, requireAuth, limit gin.HandlerFunc) {
	g := api.Group("/auth")
	g.POST("/register", limit, h.register)
	g.POST("/login", limit, h.login)
	g.POST("/refresh", h.refresh)
	g.POST("/logout", h.logout)
	g.GET("/me", requireAuth, h.me)
	g.PATCH("/me", requireAuth, h.updateMe)
	g.POST("/change-password", requireAuth, limit, h.changePassword)
}

func (h *Handler) register(c *gin.Context) {
	var in RegisterInput
	if !httpx.Bind(c, &in) {
		return
	}
	s, err := h.svc.Register(c, in)
	h.respond(c, http.StatusCreated, s, err)
}

func (h *Handler) login(c *gin.Context) {
	var in struct {
		Email    string `json:"email" binding:"required"`
		Password string `json:"password" binding:"required"`
	}
	if !httpx.Bind(c, &in) {
		return
	}
	s, err := h.svc.Login(c, in.Email, in.Password)
	h.respond(c, http.StatusOK, s, err)
}

func (h *Handler) refresh(c *gin.Context) {
	raw, err := c.Cookie(cookieName)
	if err != nil || raw == "" {
		httpx.Fail(c, httpx.Unauthorized("SESSION_EXPIRED", "Please log in."))
		return
	}
	s, err := h.svc.Refresh(c, raw)
	h.respond(c, http.StatusOK, s, err)
}

func (h *Handler) logout(c *gin.Context) {
	if raw, err := c.Cookie(cookieName); err == nil && raw != "" {
		if err := h.svc.Logout(c, raw); err != nil {
			httpx.Fail(c, err)
			return
		}
	}
	h.setCookie(c, "", -1)
	httpx.NoContent(c)
}

func (h *Handler) me(c *gin.Context) { httpx.OK(c, middleware.CurrentUser(c)) }

func (h *Handler) updateMe(c *gin.Context) {
	var in struct {
		Name  string `json:"name" binding:"required,min=2,max=80"`
		Phone string `json:"phone"`
	}
	if !httpx.Bind(c, &in) {
		return
	}
	u, err := h.svc.UpdateProfile(c, middleware.CurrentUser(c).ID, in.Name, in.Phone)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.OK(c, u)
}

func (h *Handler) changePassword(c *gin.Context) {
	var in struct {
		Current string `json:"current_password" binding:"required"`
		New     string `json:"new_password" binding:"required,min=8,max=72"`
	}
	if !httpx.Bind(c, &in) {
		return
	}
	s, err := h.svc.ChangePassword(c, middleware.CurrentUser(c).ID, in.Current, in.New)
	h.respond(c, http.StatusOK, s, err)
}

func (h *Handler) respond(c *gin.Context, status int, s Session, err error) {
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	h.setCookie(c, s.RefreshToken, int(h.refreshTTL.Seconds()))
	c.JSON(status, gin.H{"data": s})
}

func (h *Handler) setCookie(c *gin.Context, value string, maxAge int) {
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie(cookieName, value, maxAge, cookiePath, "", h.secureCookie, true)
}
