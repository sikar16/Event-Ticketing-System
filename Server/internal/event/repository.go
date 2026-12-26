package event

import (
	"context"
	"time"

	"ticker/internal/platform/database"
	"ticker/internal/platform/httpx"
	"ticker/internal/user"
)

const columns = `e.id, e.organizer_id, e.title, e.description, e.venue, e.starts_at, e.ends_at, e.price_cents,
	e.currency, e.capacity, e.sold_count, e.reserved_count, e.status, e.art, e.created_at,
	e.category_id, c.name AS category_name, c.icon AS category_icon,
	(SELECT count(*) FROM tickets t WHERE t.event_id = e.id AND t.checked_in_at IS NOT NULL) AS checked_in`

const publicColumns = `e.id, e.title, e.description, e.venue, e.starts_at, e.ends_at, e.price_cents, e.currency,
	e.capacity - e.sold_count - e.reserved_count AS available, u.name AS organizer, e.art,
	e.category_id, c.name AS category_name, c.icon AS category_icon`

const joinCategory = ` LEFT JOIN categories c ON c.id = e.category_id `

type Repository struct{}

type Filter struct {
	Query  string
	Status string
	// Category is an id, or empty for all.
	Category string
	From     *time.Time
	To       *time.Time
}

func (Repository) ListPublic(ctx context.Context, q database.Querier, f Filter, p httpx.Page) ([]Public, int, error) {
	const where = ` FROM events e JOIN users u ON u.id = e.organizer_id` + joinCategory + `
		WHERE e.status = 'published' AND e.ends_at > now()
		  AND (e.title ILIKE $1 OR e.venue ILIKE $1)
		  AND ($2::timestamptz IS NULL OR e.starts_at >= $2)
		  AND ($3::timestamptz IS NULL OR e.starts_at < $3)
		  AND ($4 = '' OR e.category_id::text = $4)`
	total, err := database.Count(ctx, q, `SELECT count(*)`+where, database.Like(f.Query), f.From, f.To, f.Category)
	if err != nil {
		return nil, 0, err
	}
	items, err := database.Many[Public](ctx, q, `SELECT `+publicColumns+where+` ORDER BY e.starts_at, e.id LIMIT $5 OFFSET $6`,
		database.Like(f.Query), f.From, f.To, f.Category, p.Size, p.Offset())
	return items, total, err
}

func (Repository) Public(ctx context.Context, q database.Querier, id string) (Public, error) {
	return database.One[Public](ctx, q, `SELECT `+publicColumns+`
		FROM events e JOIN users u ON u.id = e.organizer_id`+joinCategory+`WHERE e.id = $1 AND e.status = 'published'`, id)
}

func (Repository) ListOwned(ctx context.Context, q database.Querier, organizerID string, f Filter, p httpx.Page) ([]Event, int, error) {
	const where = ` FROM events e` + joinCategory + `WHERE e.organizer_id = $1
		AND (e.title ILIKE $2 OR e.venue ILIKE $2) AND ($3 = '' OR e.status::text = $3)
		AND ($4 = '' OR e.category_id::text = $4)`
	total, err := database.Count(ctx, q, `SELECT count(*)`+where, organizerID, database.Like(f.Query), f.Status, f.Category)
	if err != nil {
		return nil, 0, err
	}
	items, err := database.Many[Event](ctx, q, `SELECT `+columns+where+` ORDER BY e.starts_at DESC, e.id LIMIT $5 OFFSET $6`,
		organizerID, database.Like(f.Query), f.Status, f.Category, p.Size, p.Offset())
	return items, total, err
}

// Owned is the only way an organizer reads an event: another organizer's id gives no row.
func (Repository) Owned(ctx context.Context, q database.Querier, organizerID, id string) (Event, error) {
	return database.One[Event](ctx, q, `SELECT `+columns+` FROM events e`+joinCategory+`WHERE e.id = $1 AND e.organizer_id = $2`, id, organizerID)
}

// LockOwned also holds the row, so seat counters cannot move while an edit is checked.
func (Repository) LockOwned(ctx context.Context, q database.Querier, organizerID, id string) (Event, error) {
	return database.One[Event](ctx, q, `SELECT `+columns+`
		FROM events e`+joinCategory+`WHERE e.id = $1 AND e.organizer_id = $2 FOR NO KEY UPDATE OF e`, id, organizerID)
}

func (Repository) Create(ctx context.Context, q database.Querier, organizerID string, in Input) (string, error) {
	var id string
	err := q.QueryRow(ctx, `
		INSERT INTO events (organizer_id, title, description, venue, starts_at, ends_at, price_cents, capacity, art, category_id)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
		organizerID, in.Title, in.Description, in.Venue, in.StartsAt, in.EndsAt, in.PriceCents, in.Capacity, in.Art, in.CategoryID).Scan(&id)
	return id, unknownCategory(err)
}

func (Repository) Update(ctx context.Context, q database.Querier, id string, in Input) error {
	_, err := q.Exec(ctx, `
		UPDATE events SET title = $2, description = $3, venue = $4, starts_at = $5, ends_at = $6,
			price_cents = $7, capacity = $8, art = $9, category_id = $10, updated_at = now() WHERE id = $1`,
		id, in.Title, in.Description, in.Venue, in.StartsAt, in.EndsAt, in.PriceCents, in.Capacity, in.Art, in.CategoryID)
	return unknownCategory(err)
}

// unknownCategory explains a category that was deleted while the form was open.
func unknownCategory(err error) error {
	if database.IsForeignKeyViolation(err) {
		return httpx.Invalid(map[string]string{"category_id": "This category no longer exists. Choose another."})
	}
	return err
}

func (Repository) SetStatus(ctx context.Context, q database.Querier, id string, s Status) error {
	_, err := q.Exec(ctx, `
		UPDATE events SET status = $2, updated_at = now(),
			published_at = CASE WHEN $2 = 'published'::event_status THEN now() ELSE published_at END
		WHERE id = $1`, id, s)
	return err
}

func (Repository) Delete(ctx context.Context, q database.Querier, id string) error {
	_, err := q.Exec(ctx, `DELETE FROM events WHERE id = $1`, id)
	return err
}

// CanWorkDoor is the single rule for door access: own the event, or be assigned to it.
func (Repository) CanWorkDoor(ctx context.Context, q database.Querier, u user.User, eventID string) (bool, error) {
	var ok bool
	err := q.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM events WHERE id = $1 AND organizer_id = $2 AND $3 = 'organizer')
		    OR EXISTS (SELECT 1 FROM event_staff WHERE event_id = $1 AND user_id = $2 AND $3 = 'staff')`,
		eventID, u.ID, string(u.Role)).Scan(&ok)
	return ok, err
}

func (Repository) DoorEvents(ctx context.Context, q database.Querier, u user.User) ([]StaffEvent, error) {
	return database.Many[StaffEvent](ctx, q, `
		SELECT e.id, e.title, e.venue, e.starts_at, e.ends_at, e.status FROM events e
		WHERE e.status = 'published' AND (
			($2 = 'organizer' AND e.organizer_id = $1) OR
			($2 = 'staff' AND EXISTS (SELECT 1 FROM event_staff s WHERE s.event_id = e.id AND s.user_id = $1)))
		ORDER BY (e.ends_at < now()), abs(extract(epoch FROM e.starts_at - now()))`, u.ID, string(u.Role))
}

const staffColumns = `u.id, u.name, u.email, u.phone, u.is_active,
	(SELECT count(*) FROM event_staff s WHERE s.user_id = u.id) AS event_count`

func (Repository) ListStaff(ctx context.Context, q database.Querier, organizerID string) ([]StaffMember, error) {
	return database.Many[StaffMember](ctx, q, `
		SELECT `+staffColumns+` FROM users u WHERE u.created_by = $1 AND u.role = 'staff' ORDER BY u.name, u.id`, organizerID)
}

func (Repository) EventStaff(ctx context.Context, q database.Querier, eventID string) ([]StaffMember, error) {
	return database.Many[StaffMember](ctx, q, `
		SELECT `+staffColumns+` FROM users u JOIN event_staff es ON es.user_id = u.id
		WHERE es.event_id = $1 ORDER BY u.name, u.id`, eventID)
}

// ReplaceStaff assigns only accounts the organizer created and returns how many matched.
func (Repository) ReplaceStaff(ctx context.Context, q database.Querier, organizerID, eventID string, ids []string) (int, error) {
	if _, err := q.Exec(ctx, `DELETE FROM event_staff WHERE event_id = $1`, eventID); err != nil {
		return 0, err
	}
	tag, err := q.Exec(ctx, `
		INSERT INTO event_staff (event_id, user_id)
		SELECT $1, u.id FROM users u WHERE u.id = ANY($2::uuid[]) AND u.created_by = $3 AND u.role = 'staff'`,
		eventID, ids, organizerID)
	return int(tag.RowsAffected()), err
}
