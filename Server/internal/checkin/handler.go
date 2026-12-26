package checkin

import (
	"github.com/gin-gonic/gin"

	"ticker/internal/middleware"
	"ticker/internal/platform/httpx"
)

type Handler struct{ svc *Service }

func NewHandler(svc *Service) *Handler { return &Handler{svc: svc} }

// Routes expects a group that requires the staff or organizer role.
func (h *Handler) Routes(g *gin.RouterGroup) {
	g.POST("", h.verify)
	g.GET("/events/:id/recent", h.recent)
	g.GET("/events/:id/summary", h.summary)
}

func (h *Handler) verify(c *gin.Context) {
	var in struct {
		EventID      string `json:"event_id" binding:"required,uuid"`
		TicketNumber string `json:"ticket_number" binding:"max=300"`
	}
	if !httpx.Bind(c, &in) {
		return
	}
	// A refusal is a normal answer at the door, so it is a 200 with valid=false.
	res, err := h.svc.Verify(c, middleware.CurrentUser(c), in.EventID, in.TicketNumber)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.OK(c, res)
}

func (h *Handler) recent(c *gin.Context) {
	id, ok := httpx.ID(c, "id", "Event")
	if !ok {
		return
	}
	items, err := h.svc.Recent(c, middleware.CurrentUser(c), id)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.OK(c, items)
}

func (h *Handler) summary(c *gin.Context) {
	id, ok := httpx.ID(c, "id", "Event")
	if !ok {
		return
	}
	s, err := h.svc.Summary(c, middleware.CurrentUser(c), id)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.OK(c, s)
}
