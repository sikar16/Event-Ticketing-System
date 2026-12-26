package order

import (
	"strings"

	"github.com/gin-gonic/gin"

	"ticker/internal/middleware"
	"ticker/internal/payment"
	"ticker/internal/payment/simulated"
	"ticker/internal/platform/httpx"
)

type Handler struct{ svc *Service }

func NewHandler(svc *Service) *Handler { return &Handler{svc: svc} }

func (h *Handler) AttendeeRoutes(g *gin.RouterGroup) {
	g.POST("/orders", h.create)
	g.GET("/orders", h.list)
	g.GET("/orders/:id", h.get)
	g.POST("/orders/:id/cancel", h.cancel)
}

// SimulatedRoutes must be registered only when the simulated provider is active.
func (h *Handler) SimulatedRoutes(g *gin.RouterGroup) {
	g.POST("/payments/simulated/:id/complete", h.completeSimulated)
}

func (h *Handler) OrganizerRoutes(g *gin.RouterGroup) { g.GET("/orders", h.sales) }

func reply(c *gin.Context, o Order, err error) {
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.OK(c, o)
}

func (h *Handler) create(c *gin.Context) {
	key := c.GetHeader("Idempotency-Key")
	if len(key) < 8 || len(key) > 100 {
		httpx.Fail(c, httpx.BadRequest("IDEMPOTENCY_KEY_REQUIRED", "Send an Idempotency-Key header of 8 to 100 characters."))
		return
	}
	var in CreateInput
	if !httpx.Bind(c, &in) {
		return
	}
	o, err := h.svc.Create(c, middleware.CurrentUser(c), in, key)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.Created(c, o)
}

func (h *Handler) list(c *gin.Context) {
	p := httpx.ParsePage(c)
	items, total, err := h.svc.ListOwned(c, middleware.CurrentUser(c).ID, p)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.Paginated(c, items, p, total)
}

func (h *Handler) get(c *gin.Context) {
	if id, ok := httpx.ID(c, "id", "Order"); ok {
		o, err := h.svc.Owned(c, middleware.CurrentUser(c).ID, id)
		reply(c, o, err)
	}
}

func (h *Handler) cancel(c *gin.Context) {
	if id, ok := httpx.ID(c, "id", "Order"); ok {
		o, err := h.svc.Finish(c, middleware.CurrentUser(c).ID, id, payment.Result{
			Provider: "buyer", Outcome: payment.Cancelled, RawStatus: "CANCELLED_BY_BUYER",
		})
		reply(c, o, err)
	}
}

func (h *Handler) completeSimulated(c *gin.Context) {
	id, ok := httpx.ID(c, "id", "Order")
	var in struct {
		Outcome string `json:"outcome" binding:"required,oneof=success failed cancelled"`
	}
	if !ok || !httpx.Bind(c, &in) {
		return
	}
	r := payment.Result{Provider: simulated.Name, Outcome: payment.Outcome(in.Outcome), RawStatus: strings.ToUpper(in.Outcome)}
	o, err := h.svc.Finish(c, middleware.CurrentUser(c).ID, id, r)
	reply(c, o, err)
}

func (h *Handler) sales(c *gin.Context) {
	p := httpx.ParsePage(c)
	items, total, err := h.svc.Sales(c, middleware.CurrentUser(c).ID, SaleFilter{
		EventID: c.Query("event_id"), Status: c.Query("status"), Query: c.Query("q"),
	}, p)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.Paginated(c, items, p, total)
}
