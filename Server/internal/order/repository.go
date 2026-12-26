package order

import (
	"context"
	"time"

	"ticker/internal/platform/database"
	"ticker/internal/platform/httpx"
)

const selectOrder = `SELECT o.id, o.merchant_order_id, o.user_id, o.event_id, e.title AS event_title,
	e.art AS event_art, e.starts_at AS event_starts_at, o.quantity, o.unit_price_cents, o.total_cents, o.currency, o.status,
	o.payment_provider, o.payment_url, o.expires_at, o.paid_at, o.created_at
	FROM orders o JOIN events e ON e.id = o.event_id `

type Repository struct{}

type reservation struct {
	Title      string `db:"title"`
	PriceCents int64  `db:"price_cents"`
	Currency   string `db:"currency"`
}

// Reserve holds seats, or returns pgx.ErrNoRows when it cannot.
//
// This one statement is what prevents overselling. PostgreSQL locks the event row for the
// UPDATE; a second buyer waits, then the WHERE is evaluated again on the new counters.
func (Repository) Reserve(ctx context.Context, q database.Querier, eventID string, quantity int) (reservation, error) {
	return database.One[reservation](ctx, q, `
		UPDATE events SET reserved_count = reserved_count + $2, updated_at = now()
		WHERE id = $1 AND status = 'published' AND ends_at > now()
		  AND sold_count + reserved_count + $2 <= capacity
		RETURNING title, price_cents, currency`, eventID, quantity)
}

func (Repository) Insert(ctx context.Context, q database.Querier, o Order, key string) (string, error) {
	var id string
	err := q.QueryRow(ctx, `
		INSERT INTO orders (merchant_order_id, user_id, event_id, quantity, unit_price_cents, total_cents,
			currency, payment_provider, idempotency_key, expires_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
		o.MerchantOrderID, o.UserID, o.EventID, o.Quantity, o.UnitPriceCents, o.TotalCents,
		o.Currency, o.Provider, key, o.ExpiresAt).Scan(&id)
	return id, err
}

func (Repository) ByKey(ctx context.Context, q database.Querier, userID, key string) (Order, error) {
	return database.One[Order](ctx, q, selectOrder+`WHERE o.user_id = $1 AND o.idempotency_key = $2`, userID, key)
}

func (Repository) Owned(ctx context.Context, q database.Querier, userID, id string) (Order, error) {
	return database.One[Order](ctx, q, selectOrder+`WHERE o.id = $1 AND o.user_id = $2`, id, userID)
}

func (Repository) ListOwned(ctx context.Context, q database.Querier, userID string, p httpx.Page) ([]Order, int, error) {
	total, err := database.Count(ctx, q, `SELECT count(*) FROM orders WHERE user_id = $1`, userID)
	if err != nil {
		return nil, 0, err
	}
	items, err := database.Many[Order](ctx, q, selectOrder+`WHERE o.user_id = $1 ORDER BY o.created_at DESC, o.id LIMIT $2 OFFSET $3`,
		userID, p.Size, p.Offset())
	return items, total, err
}

// HeldBy counts seats a person already has for an event, paid or being paid.
func (Repository) HeldBy(ctx context.Context, q database.Querier, userID, eventID string) (int, error) {
	return database.Count(ctx, q, `
		SELECT COALESCE(sum(quantity), 0) FROM orders
		WHERE user_id = $1 AND event_id = $2 AND status IN ('pending', 'paid')`, userID, eventID)
}

func (Repository) SetCheckout(ctx context.Context, q database.Querier, id, url, reference string) error {
	_, err := q.Exec(ctx, `UPDATE orders SET payment_url = $2, provider_reference = NULLIF($3, ''), updated_at = now()
		WHERE id = $1`, id, url, reference)
	return err
}

func (Repository) SetStatus(ctx context.Context, q database.Querier, id string, s Status) error {
	_, err := q.Exec(ctx, `
		UPDATE orders SET status = $2, updated_at = now(),
			paid_at = CASE WHEN $2 = 'paid'::order_status THEN now() ELSE paid_at END
		WHERE id = $1`, id, s)
	return err
}

func (Repository) Overdue(ctx context.Context, q database.Querier, now time.Time) ([]string, error) {
	rows, err := q.Query(ctx, `
		SELECT merchant_order_id FROM orders WHERE status = 'pending' AND expires_at < $1
		ORDER BY expires_at LIMIT 100`, now)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var ids []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}

type SaleFilter struct{ EventID, Status, Query string }

// Sales is scoped by organizer in SQL, so another organizer's event id returns nothing.
func (Repository) Sales(ctx context.Context, q database.Querier, organizerID string, f SaleFilter, p httpx.Page) ([]Sale, int, error) {
	const from = ` FROM orders o JOIN events e ON e.id = o.event_id JOIN users u ON u.id = o.user_id
		WHERE e.organizer_id = $1 AND ($2 = '' OR o.event_id::text = $2) AND ($3 = '' OR o.status::text = $3)
		  AND (u.name ILIKE $4 OR u.email::text ILIKE $4 OR o.merchant_order_id ILIKE $4 OR e.title ILIKE $4)`
	args := []any{organizerID, f.EventID, f.Status, database.Like(f.Query)}
	total, err := database.Count(ctx, q, `SELECT count(*)`+from, args...)
	if err != nil {
		return nil, 0, err
	}
	items, err := database.Many[Sale](ctx, q, `SELECT o.id, o.merchant_order_id, o.event_id, e.title AS event_title,
		u.name AS buyer_name, u.email AS buyer_email, o.quantity, o.total_cents, o.currency, o.status, o.created_at`+
		from+` ORDER BY o.created_at DESC, o.id LIMIT $5 OFFSET $6`, append(args, p.Size, p.Offset())...)
	return items, total, err
}
