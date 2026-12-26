package event

import (
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"ticker/internal/middleware"
	"ticker/internal/platform/httpx"
)

type Handler struct{ svc *Service }

func NewHandler(svc *Service) *Handler { return &Handler{svc: svc} }

func (h *Handler) PublicRoutes(api *gin.RouterGroup) {
	api.GET("/events", h.listPublic)
	api.GET("/events/:id", h.public)
}

// OrganizerRoutes expects a group that already requires the organizer role.
func (h *Handler) OrganizerRoutes(g *gin.RouterGroup) {
	g.GET("/events", h.listOwned)
	g.POST("/events", h.create)
	g.GET("/events/:id", h.owned)
	g.PATCH("/events/:id", h.update)
	g.DELETE("/events/:id", h.delete)
	g.POST("/events/:id/publish", h.publish)
	g.POST("/events/:id/cancel", h.cancel)
	g.GET("/events/:id/staff", h.eventStaff)
	g.PUT("/events/:id/staff", h.setEventStaff)
	g.GET("/staff", h.listStaff)
	g.POST("/staff", h.createStaff)
	g.PATCH("/staff/:id", h.updateStaff)
}

// DoorRoutes expects a group that requires the staff or organizer role.
func (h *Handler) DoorRoutes(g *gin.RouterGroup) { g.GET("/events", h.doorEvents) }

func me(c *gin.Context) string { return middleware.CurrentUser(c).ID }

func reply(c *gin.Context, data any, err error) {
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.OK(c, data)
}

func categoryFilter(c *gin.Context) (string, bool) {
	raw := c.Query("category")
	if raw == "" {
		return "", true
	}
	id, err := uuid.Parse(raw)
	if err != nil {
		httpx.Fail(c, httpx.BadRequest("BAD_REQUEST", "category must be an id."))
		return "", false
	}
	return id.String(), true
}

func (h *Handler) listPublic(c *gin.Context) {
	category, ok := categoryFilter(c)
	if !ok {
		return
	}
	f := Filter{Query: c.Query("q"), Category: category}
	for key, dst := range map[string]**time.Time{"from": &f.From, "to": &f.To} {
		if raw := c.Query(key); raw != "" {
			t, err := time.Parse(time.RFC3339, raw)
			if err != nil {
				httpx.Fail(c, httpx.BadRequest("BAD_REQUEST", key+" must be an RFC 3339 time."))
				return
			}
			*dst = &t
		}
	}
	p := httpx.ParsePage(c)
	items, total, err := h.svc.ListPublic(c, f, p)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.Paginated(c, items, p, total)
}

func (h *Handler) public(c *gin.Context) {
	if id, ok := httpx.ID(c, "id", "Event"); ok {
		e, err := h.svc.Public(c, id)
		reply(c, e, err)
	}
}

func (h *Handler) listOwned(c *gin.Context) {
	category, ok := categoryFilter(c)
	if !ok {
		return
	}
	p := httpx.ParsePage(c)
	items, total, err := h.svc.ListOwned(c, me(c), Filter{Query: c.Query("q"), Status: c.Query("status"), Category: category}, p)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.Paginated(c, items, p, total)
}

func (h *Handler) create(c *gin.Context) {
	var in Input
	if !httpx.Bind(c, &in) {
		return
	}
	e, err := h.svc.Create(c, me(c), in)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.Created(c, e)
}

func (h *Handler) owned(c *gin.Context) {
	if id, ok := httpx.ID(c, "id", "Event"); ok {
		e, err := h.svc.Owned(c, me(c), id)
		reply(c, e, err)
	}
}

func (h *Handler) update(c *gin.Context) {
	id, ok := httpx.ID(c, "id", "Event")
	var in Input
	if !ok || !httpx.Bind(c, &in) {
		return
	}
	e, err := h.svc.Update(c, me(c), id, in)
	reply(c, e, err)
}

func (h *Handler) delete(c *gin.Context) {
	id, ok := httpx.ID(c, "id", "Event")
	if !ok {
		return
	}
	if err := h.svc.Delete(c, me(c), id); err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.NoContent(c)
}

func (h *Handler) publish(c *gin.Context) {
	if id, ok := httpx.ID(c, "id", "Event"); ok {
		e, err := h.svc.Publish(c, me(c), id)
		reply(c, e, err)
	}
}

func (h *Handler) cancel(c *gin.Context) {
	if id, ok := httpx.ID(c, "id", "Event"); ok {
		e, err := h.svc.Cancel(c, me(c), id)
		reply(c, e, err)
	}
}

func (h *Handler) doorEvents(c *gin.Context) {
	items, err := h.svc.DoorEvents(c, middleware.CurrentUser(c))
	reply(c, items, err)
}

func (h *Handler) listStaff(c *gin.Context) {
	items, err := h.svc.ListStaff(c, me(c))
	reply(c, items, err)
}

func (h *Handler) createStaff(c *gin.Context) {
	var in StaffInput
	if !httpx.Bind(c, &in) {
		return
	}
	u, err := h.svc.CreateStaff(c, me(c), in)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.Created(c, u)
}

func (h *Handler) updateStaff(c *gin.Context) {
	id, ok := httpx.ID(c, "id", "Staff member")
	var in StaffUpdate
	if !ok || !httpx.Bind(c, &in) {
		return
	}
	u, err := h.svc.UpdateStaff(c, me(c), id, in)
	reply(c, u, err)
}

func (h *Handler) eventStaff(c *gin.Context) {
	if id, ok := httpx.ID(c, "id", "Event"); ok {
		items, err := h.svc.EventStaff(c, me(c), id)
		reply(c, items, err)
	}
}

func (h *Handler) setEventStaff(c *gin.Context) {
	id, ok := httpx.ID(c, "id", "Event")
	var in struct {
		UserIDs []string `json:"user_ids" binding:"required,max=200,dive,uuid"`
	}
	if !ok || !httpx.Bind(c, &in) {
		return
	}
	items, err := h.svc.SetEventStaff(c, me(c), id, in.UserIDs)
	reply(c, items, err)
}
