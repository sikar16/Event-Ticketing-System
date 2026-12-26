package category

import (
	"context"
	"errors"
	"regexp"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"ticker/internal/middleware"
	"ticker/internal/platform/database"
	"ticker/internal/platform/httpx"
)

// Public is an entry in the catalogue's filter.
type Public struct {
	ID     string `db:"id" json:"id"`
	Name   string `db:"name" json:"name"`
	Icon   string `db:"icon" json:"icon"`
	Events int    `db:"events" json:"event_count"` // on sale now
}

// Category is the organizer's view.
type Category struct {
	ID     string `db:"id" json:"id"`
	Name   string `db:"name" json:"name"`
	Icon   string `db:"icon" json:"icon"`
	Events int    `db:"events" json:"event_count"` // the caller's own events
	Mine   bool   `db:"mine" json:"mine"`          // the caller may change it
}

type input struct {
	Name string `json:"name" binding:"required,min=2,max=40"`
	Icon string `json:"icon" binding:"required"`
}

type Handler struct{ pool *pgxpool.Pool }

func NewHandler(pool *pgxpool.Pool) *Handler { return &Handler{pool: pool} }

func (h *Handler) PublicRoutes(api *gin.RouterGroup) { api.GET("/categories", h.listPublic) }

// OrganizerRoutes expects a group that already requires the organizer role.
func (h *Handler) OrganizerRoutes(g *gin.RouterGroup) {
	g.GET("/categories", h.list)
	g.POST("/categories", h.create)
	g.PATCH("/categories/:id", h.update)
	g.DELETE("/categories/:id", h.delete)
}

// listPublic leaves out categories with nothing on sale, so no filter leads to an empty page.
func (h *Handler) listPublic(c *gin.Context) {
	items, err := database.Many[Public](c, h.pool, `
		SELECT c.id, c.name, c.icon, count(*) AS events
		FROM categories c JOIN events e ON e.category_id = c.id
		WHERE e.status = 'published' AND e.ends_at > now()
		GROUP BY c.id ORDER BY c.name`)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.OK(c, items)
}

const columns = `SELECT c.id, c.name, c.icon, COALESCE(c.created_by = $1, false) AS mine,
	(SELECT count(*) FROM events e WHERE e.category_id = c.id AND e.organizer_id = $1) AS events FROM categories c`

func (h *Handler) list(c *gin.Context) {
	items, err := database.Many[Category](c, h.pool, columns+` ORDER BY c.name`, me(c))
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.OK(c, items)
}

func (h *Handler) one(ctx context.Context, userID, id string) (Category, error) {
	item, err := database.One[Category](ctx, h.pool, columns+` WHERE c.id = $2`, userID, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return item, httpx.NotFound("Category")
	}
	return item, err
}

func (h *Handler) create(c *gin.Context) {
	in, ok := bind(c)
	if !ok {
		return
	}
	var id string
	err := h.pool.QueryRow(c, `INSERT INTO categories (name, icon, created_by) VALUES ($1, $2, $3) RETURNING id`,
		in.Name, in.Icon, me(c)).Scan(&id)
	if err != nil {
		httpx.Fail(c, nameTaken(err))
		return
	}
	item, err := h.one(c, me(c), id)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.Created(c, item)
}

func (h *Handler) update(c *gin.Context) {
	id, ok := httpx.ID(c, "id", "Category")
	if !ok {
		return
	}
	in, ok := bind(c)
	if !ok {
		return
	}
	err := h.change(c, id, `UPDATE categories SET name = $3, icon = $4, updated_at = now()
		WHERE id = $1 AND created_by = $2`, in.Name, in.Icon)
	if err != nil {
		httpx.Fail(c, nameTaken(err))
		return
	}
	item, err := h.one(c, me(c), id)
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.OK(c, item)
}

func (h *Handler) delete(c *gin.Context) {
	id, ok := httpx.ID(c, "id", "Category")
	if !ok {
		return
	}
	err := h.change(c, id, `DELETE FROM categories WHERE id = $1 AND created_by = $2`)
	if database.IsForeignKeyViolation(err) {
		err = httpx.Conflict("CATEGORY_IN_USE", "Events still use this category, so it cannot be deleted.")
	}
	if err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.NoContent(c)
}

// change runs SQL limited to the caller's own category ($1 is the id, $2 the caller). When it
// touches nothing, the reason is told apart: the list is shared, so there is nothing to hide.
func (h *Handler) change(c *gin.Context, id, sql string, args ...any) error {
	tag, err := h.pool.Exec(c, sql, append([]any{id, me(c)}, args...)...)
	if err != nil || tag.RowsAffected() > 0 {
		return err
	}
	if _, err := h.one(c, me(c), id); err != nil {
		return err
	}
	return httpx.Forbidden("Only the organizer who created this category can change it.")
}

func me(c *gin.Context) string { return middleware.CurrentUser(c).ID }

var iconFormat = regexp.MustCompile(`^[a-z-]{1,30}$`)

func bind(c *gin.Context) (input, bool) {
	var in input
	if !httpx.Bind(c, &in) {
		return in, false
	}
	in.Name = strings.Join(strings.Fields(in.Name), " ")
	fields := map[string]string{}
	if len([]rune(in.Name)) < 2 {
		fields["name"] = "Use at least 2 characters."
	}
	if !iconFormat.MatchString(in.Icon) {
		fields["icon"] = "Choose an icon."
	}
	if len(fields) > 0 {
		httpx.Fail(c, httpx.Invalid(fields))
		return in, false
	}
	return in, true
}

func nameTaken(err error) error {
	if database.IsUniqueViolation(err) {
		return httpx.Invalid(map[string]string{"name": "This category already exists."})
	}
	return err
}
