// Package seed fills an empty database with sample events, orders and test logins.
package seed

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"ticker/internal/platform/database"
	"ticker/internal/ticket"
	"ticker/internal/user"
)

const (
	Password = "Password123!"
	// Fixed codes, so the README can say what to type on the verify page.
	ValidCode = "TK-DEM0-T1CK-ET00-0001"
	UsedCode  = "TK-DEM0-T1CK-ET00-0002"
)

type sample struct {
	title, description, venue string
	startsIn, length          time.Duration
	price                     int64
	capacity                  int
	status, art, category     string
}

// Run is safe to repeat: it does nothing when the first organizer already exists.
func Run(ctx context.Context, pool *pgxpool.Pool) error {
	var exists bool
	if err := pool.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM users WHERE email = 'organizer@ticker.test')`).Scan(&exists); err != nil {
		return err
	}
	if exists {
		slog.Info("seed: sample data already present")
		return nil
	}
	hash, err := user.HashPassword(Password)
	if err != nil {
		return err
	}
	if err := database.WithTx(ctx, pool, func(tx pgx.Tx) error { return insert(ctx, tx, hash) }); err != nil {
		return fmt.Errorf("seed: %w", err)
	}
	slog.Info("seed: created sample data", "password", Password,
		"logins", "organizer@ticker.test, organizer2@ticker.test, staff@ticker.test, attendee@ticker.test, attendee2@ticker.test",
		"valid_ticket", ValidCode)
	return nil
}

func insert(ctx context.Context, tx pgx.Tx, hash string) error {
	var repo user.Repository
	account := func(name, email, phone string, role user.Role, createdBy *string) (string, error) {
		u, err := repo.Create(ctx, tx, user.User{Name: name, Email: email, Phone: &phone, PasswordHash: hash, Role: role, CreatedBy: createdBy})
		return u.ID, err
	}
	organizer, err := account("Selam Events", "organizer@ticker.test", "251911000001", user.RoleOrganizer, nil)
	if err != nil {
		return err
	}
	organizer2, err := account("Blue Nile Productions", "organizer2@ticker.test", "251911000002", user.RoleOrganizer, nil)
	if err != nil {
		return err
	}
	staff, err := account("Sara Tesfaye", "staff@ticker.test", "251911000003", user.RoleStaff, &organizer)
	if err != nil {
		return err
	}
	attendee, err := account("Abel Kebede", "attendee@ticker.test", "251911000004", user.RoleAttendee, nil)
	if err != nil {
		return err
	}
	attendee2, err := account("Hana Girma", "attendee2@ticker.test", "251911000005", user.RoleAttendee, nil)
	if err != nil {
		return err
	}
	guests := []string{attendee2}
	for i, name := range []string{"Dawit Alemu", "Meron Tadesse", "Yonas Bekele", "Liya Haile", "Samuel Worku"} {
		id, err := account(name, fmt.Sprintf("guest%d@ticker.test", i+1), fmt.Sprintf("25191100001%d", i), user.RoleAttendee, nil)
		if err != nil {
			return err
		}
		guests = append(guests, id)
	}

	// The usual categories come with the migrations; this one shows an organizer's own.
	if _, err := tx.Exec(ctx, `INSERT INTO categories (name, icon, created_by) VALUES ('Workshops', 'graduation-cap', $1)
		ON CONFLICT (name) DO NOTHING`, organizer); err != nil {
		return err
	}

	const day = 24 * time.Hour
	event := func(owner string, s sample) (string, error) {
		start := time.Now().Add(s.startsIn).Truncate(time.Hour)
		var id string
		err := tx.QueryRow(ctx, `
			INSERT INTO events (organizer_id, title, description, venue, starts_at, ends_at, price_cents, capacity, status, art, category_id, published_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, (SELECT id FROM categories WHERE name = $11), CASE WHEN $9 = 'draft'::event_status THEN NULL ELSE now() END) RETURNING id`,
			owner, s.title, s.description, s.venue, start, start.Add(s.length), s.price, s.capacity, s.status, s.art, s.category).Scan(&id)
		return id, err
	}
	jazz, err := event(organizer, sample{"Addis Jazz Night", "An evening of Ethio-jazz with a live band. Doors open one hour before the show.",
		"Ghion Hotel Garden, Addis Ababa", 2 * day, 5 * time.Hour, 35000, 200, "published", "meskel-wine", "Music"})
	if err != nil {
		return err
	}
	meetup, err := event(organizer, sample{"Startup Meetup", "A small round table for founders. Seats are very limited.",
		"iceaddis, Addis Ababa", 5 * day, 3 * time.Hour, 15000, 5, "published", "zigzag-royal", "Business"})
	if err != nil {
		return err
	}
	if _, err := event(organizer, sample{"Tech Summit 2027", "Talks and workshops on software in East Africa. Free entry, ticket required.",
		"Skylight Hotel, Addis Ababa", 30 * day, 9 * time.Hour, 0, 500, "published", "diamond-emerald", "Technology"}); err != nil {
		return err
	}
	if _, err := event(organizer, sample{"Photography Workshop", "Draft: agenda still to be confirmed.",
		"Studio 11, Bole", 20 * day, 4 * time.Hour, 50000, 20, "draft", "hourglass-violet", "Workshops"}); err != nil {
		return err
	}
	past, err := event(organizer, sample{"Coffee Culture Festival", "Tastings, ceremonies and music.",
		"Friendship Park, Addis Ababa", -10 * day, 8 * time.Hour, 10000, 100, "published", "star-gold", "Food & drink"})
	if err != nil {
		return err
	}
	if _, err := event(organizer2, sample{"Bahir Dar Lake Concert", "Live music on the shore of Lake Tana.",
		"Lakeside Stage, Bahir Dar", 12 * day, 6 * time.Hour, 40000, 300, "published", "star-tricolour", "Music"}); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO event_staff (event_id, user_id) VALUES ($1, $3), ($2, $3)`, jazz, past, staff); err != nil {
		return err
	}

	n := 0
	order := func(eventID, buyer string, qty int, status string, ago time.Duration, codes ...string) error {
		n++
		var id string
		if err := tx.QueryRow(ctx, `
			INSERT INTO orders (merchant_order_id, user_id, event_id, quantity, unit_price_cents, total_cents, currency,
				status, payment_provider, idempotency_key, expires_at, paid_at, created_at)
			SELECT $1::text, $2, id, $4::int, price_cents, price_cents * $4::int, currency, $5, 'simulated', $1::text, $6,
				CASE WHEN $5 = 'paid'::order_status THEN $6::timestamptz END, $6
			FROM events WHERE id = $3 RETURNING id`,
			fmt.Sprintf("TKSEED%04d", n), buyer, eventID, qty, status, time.Now().Add(-ago)).Scan(&id); err != nil {
			return err
		}
		if status != "paid" {
			return nil
		}
		for i := range qty {
			code := ticket.NewCode()
			if i < len(codes) {
				code = codes[i]
			}
			if _, err := tx.Exec(ctx, `INSERT INTO tickets (code, order_id, event_id, owner_id, created_at) VALUES ($1, $2, $3, $4, $5)`,
				code, id, eventID, buyer, time.Now().Add(-ago)); err != nil {
				return err
			}
		}
		return nil
	}
	if err := order(jazz, attendee, 2, "paid", 3*day, ValidCode, UsedCode); err != nil {
		return err
	}
	if err := order(meetup, attendee, 1, "failed", day); err != nil {
		return err
	}
	if err := order(meetup, guests[1], 2, "paid", 2*day); err != nil {
		return err
	}
	if err := order(meetup, guests[2], 1, "paid", day); err != nil {
		return err
	}
	for i, g := range guests {
		if err := order(jazz, g, 2+i, "paid", time.Duration(i)*day+2*time.Hour); err != nil {
			return err
		}
		if err := order(past, g, 3+i, "paid", time.Duration(12+i)*day); err != nil {
			return err
		}
	}

	for _, sql := range []string{
		// Counters always equal the paid tickets.
		`UPDATE events e SET sold_count = (SELECT count(*) FROM tickets t WHERE t.event_id = e.id)`,
		`UPDATE tickets SET status = 'used', checked_in_by = '` + staff + `', checked_in_at = now() - interval '10 days' WHERE event_id = '` + past + `'`,
		`UPDATE tickets SET status = 'used', checked_in_by = '` + staff + `', checked_in_at = now() - interval '1 hour' WHERE code = '` + UsedCode + `'`,
	} {
		if _, err := tx.Exec(ctx, sql); err != nil {
			return err
		}
	}
	return nil
}
