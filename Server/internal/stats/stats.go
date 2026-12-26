// Package stats answers the organizer's "how is it going" questions.
package stats

import (
	"errors"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"ticker/internal/middleware"
	"ticker/internal/platform/database"
	"ticker/internal/platform/httpx"
)

type totals struct {
	Capacity     int   `db:"capacity" json:"capacity"`
	Sold         int   `db:"sold" json:"sold"`
	Reserved     int   `db:"reserved" json:"reserved"`
	Available    int   `db:"available" json:"available"`
	CheckedIn    int   `db:"checked_in" json:"checked_in"`
	RevenueCents int64 `db:"revenue_cents" json:"revenue_cents"`
}

type day struct {
	Date    string `db:"date" json:"date"`
	Tickets int    `db:"tickets" json:"tickets"`
}

type statusCount struct {
	Status string `db:"status" json:"status"`
	Count  int    `db:"count" json:"count"`
}

type overview struct {
	PublishedEvents int   `db:"published_events" json:"published_events"`
	TotalEvents     int   `db:"total_events" json:"total_events"`
	Sold            int   `db:"sold" json:"sold"`
	CheckedIn       int   `db:"checked_in" json:"checked_in"`
	RevenueCents    int64 `db:"revenue_cents" json:"revenue_cents"`
}

type Handler struct{ pool *pgxpool.Pool }

func NewHandler(pool *pgxpool.Pool) *Handler { return &Handler{pool: pool} }

func (h *Handler) OrganizerRoutes(g *gin.RouterGroup) {
	g.GET("/events/:id/stats", h.event)
	g.GET("/overview", h.overview)
}

func (h *Handler) event(c *gin.Context) {
	id, ok := httpx.ID(c, "id", "Event")
	if !ok {
		return
	}
	t, err := database.One[totals](c, h.pool, `
		SELECT capacity, sold_count AS sold, reserved_count AS reserved,
			capacity - sold_count - reserved_count AS available,
			(SELECT count(*) FROM tickets t WHERE t.event_id = e.id AND t.checked_in_at IS NOT NULL) AS checked_in,
			(SELECT COALESCE(sum(total_cents), 0)::bigint FROM orders o WHERE o.event_id = e.id AND o.status = 'paid') AS revenue_cents
		FROM events e WHERE id = $1 AND organizer_id = $2`, id, middleware.CurrentUser(c).ID)
	if errors.Is(err, pgx.ErrNoRows) {
		err = httpx.NotFound("Event")
	}
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	days, err := database.Many[day](c, h.pool, `
		SELECT to_char(created_at AT TIME ZONE 'Africa/Addis_Ababa', 'YYYY-MM-DD') AS date, count(*) AS tickets
		FROM tickets WHERE event_id = $1 GROUP BY 1 ORDER BY 1`, id)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	orders, err := database.Many[statusCount](c, h.pool, `
		SELECT status::text AS status, count(*) AS count FROM orders WHERE event_id = $1 GROUP BY 1 ORDER BY 1`, id)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.OK(c, struct {
		totals
		SalesByDay []day         `json:"sales_by_day"`
		Orders     []statusCount `json:"orders"`
	}{t, days, orders})
}

func (h *Handler) overview(c *gin.Context) {
	o, err := database.One[overview](c, h.pool, `
		SELECT count(*) FILTER (WHERE status = 'published' AND ends_at > now()) AS published_events,
			count(*) AS total_events, COALESCE(sum(sold_count), 0)::int AS sold,
			(SELECT count(*) FROM tickets t JOIN events x ON x.id = t.event_id
				WHERE x.organizer_id = $1 AND t.checked_in_at IS NOT NULL) AS checked_in,
			(SELECT COALESCE(sum(o.total_cents), 0)::bigint FROM orders o JOIN events x ON x.id = o.event_id
				WHERE x.organizer_id = $1 AND o.status = 'paid') AS revenue_cents
		FROM events WHERE organizer_id = $1`, middleware.CurrentUser(c).ID)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.OK(c, o)
}
