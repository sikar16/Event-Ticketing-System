// Package ticket issues tickets and lets the right people read them.
package ticket

import (
	"context"
	"errors"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"ticker/internal/middleware"
	"ticker/internal/platform/database"
	"ticker/internal/platform/httpx"
)

// Owned is a ticket as its holder sees it.
type Owned struct {
	ID           string     `db:"id" json:"id"`
	Code         string     `db:"code" json:"code"`
	OrderID      string     `db:"order_id" json:"order_id"`
	Status       string     `db:"status" json:"status"`
	CheckedInAt  *time.Time `db:"checked_in_at" json:"checked_in_at"`
	HolderName   string     `db:"holder_name" json:"holder_name"`
	EventID      string     `db:"event_id" json:"event_id"`
	EventTitle   string     `db:"event_title" json:"event_title"`
	EventArt     string     `db:"event_art" json:"event_art"`
	CategoryID   *string    `db:"category_id" json:"category_id"`
	CategoryName *string    `db:"category_name" json:"category_name"`
	CategoryIcon *string    `db:"category_icon" json:"category_icon"`
	Venue        string     `db:"venue" json:"venue"`
	StartsAt     time.Time  `db:"starts_at" json:"starts_at"`
	EndsAt       time.Time  `db:"ends_at" json:"ends_at"`
}

// Attendee is a ticket as the event's organizer sees it.
type Attendee struct {
	ID          string     `db:"id" json:"id"`
	Code        string     `db:"code" json:"code"`
	Status      string     `db:"status" json:"status"`
	HolderName  string     `db:"holder_name" json:"holder_name"`
	HolderEmail string     `db:"holder_email" json:"holder_email"`
	CheckedInAt *time.Time `db:"checked_in_at" json:"checked_in_at"`
	CheckedInBy *string    `db:"checked_in_by" json:"checked_in_by"`
}

// Issue creates n tickets for a paid order. It must run in the transaction that marks it paid.
func Issue(ctx context.Context, tx pgx.Tx, orderID, eventID, ownerID string, n int) error {
	for issued := 0; issued < n; {
		tag, err := tx.Exec(ctx, `
			INSERT INTO tickets (code, order_id, event_id, owner_id) VALUES ($1, $2, $3, $4)
			ON CONFLICT (code) DO NOTHING`, NewCode(), orderID, eventID, ownerID)
		if err != nil {
			return err
		}
		issued += int(tag.RowsAffected()) // a code collision inserts nothing and is tried again
	}
	return nil
}

const ownedSelect = `SELECT t.id, t.code, t.order_id, t.status, t.checked_in_at, u.name AS holder_name,
	e.id AS event_id, e.title AS event_title, e.art AS event_art, e.venue, e.starts_at, e.ends_at,
	e.category_id, c.name AS category_name, c.icon AS category_icon
	FROM tickets t JOIN events e ON e.id = t.event_id JOIN users u ON u.id = t.owner_id
	LEFT JOIN categories c ON c.id = e.category_id
	WHERE t.owner_id = $1`

type Handler struct{ pool *pgxpool.Pool }

func NewHandler(pool *pgxpool.Pool) *Handler { return &Handler{pool: pool} }

func (h *Handler) AttendeeRoutes(g *gin.RouterGroup) {
	g.GET("/tickets", h.list)
	g.GET("/tickets/:id", h.get)
}

func (h *Handler) OrganizerRoutes(g *gin.RouterGroup) { g.GET("/events/:id/tickets", h.attendees) }

func (h *Handler) list(c *gin.Context) {
	items, err := database.Many[Owned](c, h.pool, ownedSelect+` ORDER BY e.starts_at, t.created_at, t.id LIMIT 500`,
		middleware.CurrentUser(c).ID)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.OK(c, items)
}

func (h *Handler) get(c *gin.Context) {
	id, ok := httpx.ID(c, "id", "Ticket")
	if !ok {
		return
	}
	t, err := database.One[Owned](c, h.pool, ownedSelect+` AND t.id = $2`, middleware.CurrentUser(c).ID, id)
	if errors.Is(err, pgx.ErrNoRows) {
		err = httpx.NotFound("Ticket")
	}
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.OK(c, t)
}

func (h *Handler) attendees(c *gin.Context) {
	id, ok := httpx.ID(c, "id", "Event")
	if !ok {
		return
	}
	organizer := middleware.CurrentUser(c).ID
	owned, err := database.Count(c, h.pool, `SELECT count(*) FROM events WHERE id = $1 AND organizer_id = $2`, id, organizer)
	if err == nil && owned == 0 {
		err = httpx.NotFound("Event")
	}
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	const from = ` FROM tickets t JOIN users u ON u.id = t.owner_id LEFT JOIN users s ON s.id = t.checked_in_by
		WHERE t.event_id = $1 AND ($2 = '' OR t.status::text = $2)
		  AND (u.name ILIKE $3 OR u.email::text ILIKE $3 OR t.code ILIKE $3)`
	p := httpx.ParsePage(c)
	status, search := c.Query("status"), database.Like(c.Query("q"))
	total, err := database.Count(c, h.pool, `SELECT count(*)`+from, id, status, search)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	items, err := database.Many[Attendee](c, h.pool, `
		SELECT t.id, t.code, t.status, u.name AS holder_name, u.email AS holder_email, t.checked_in_at, s.name AS checked_in_by`+
		from+` ORDER BY u.name, t.id LIMIT $4 OFFSET $5`, id, status, search, p.Size, p.Offset())
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.Paginated(c, items, p, total)
}
