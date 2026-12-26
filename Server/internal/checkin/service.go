// Package checkin decides at the door whether a ticket lets its holder in. The order of
// checks, result shape and codes follow verifyTicketForStaff in the Debora project.
package checkin

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"ticker/internal/event"
	"ticker/internal/platform/database"
	"ticker/internal/platform/httpx"
	"ticker/internal/ticket"
	"ticker/internal/user"
)

type Code string

const (
	Valid           Code = "VALID"
	AlreadyVerified Code = "ALREADY_VERIFIED"
	NotFound        Code = "NOT_FOUND"
	Unpaid          Code = "UNPAID"
	InvalidInput    Code = "INVALID_INPUT"
	WrongEvent      Code = "WRONG_EVENT"
	Void            Code = "VOID"
)

type Verifier struct {
	Name string `json:"name"`
}

// GateTicket is all door staff see: no phone, email or payment details.
type GateTicket struct {
	TicketNumber string     `json:"ticket_number"`
	GuestName    string     `json:"guest_name"`
	EventTitle   string     `json:"event_title"`
	IsVerified   bool       `json:"is_verified"`
	VerifiedAt   *time.Time `json:"verified_at"`
	VerifiedBy   *Verifier  `json:"verified_by"`
}

type Result struct {
	Valid        bool        `json:"valid"`
	Code         Code        `json:"code"`
	Message      string      `json:"message"`
	TicketNumber string      `json:"ticket_number"`
	VerifiedAt   time.Time   `json:"verified_at"`
	Ticket       *GateTicket `json:"ticket"`
}

type Recent struct {
	ID           string    `db:"id" json:"id"`
	TicketNumber string    `db:"code" json:"ticket_number"`
	Code         Code      `db:"result" json:"code"`
	GuestName    *string   `db:"guest_name" json:"guest_name"`
	StaffName    string    `db:"staff_name" json:"staff_name"`
	CreatedAt    time.Time `db:"created_at" json:"created_at"`
}

type Summary struct {
	Sold      int `db:"sold" json:"sold"`
	CheckedIn int `db:"checked_in" json:"checked_in"`
}

type Service struct {
	pool   *pgxpool.Pool
	events event.Repository
	zone   *time.Location
}

func NewService(pool *pgxpool.Pool) *Service {
	return &Service{pool: pool, zone: time.FixedZone("EAT", 3*60*60)}
}

type record struct {
	ID           string     `db:"id"`
	EventID      string     `db:"event_id"`
	EventTitle   string     `db:"event_title"`
	Status       string     `db:"status"`
	OrderStatus  string     `db:"order_status"`
	GuestName    string     `db:"guest_name"`
	VerifiedAt   *time.Time `db:"checked_in_at"`
	VerifiedName *string    `db:"verified_name"`
}

func (s *Service) find(ctx context.Context, code string) (record, error) {
	return database.One[record](ctx, s.pool, `
		SELECT t.id, t.event_id, e.title AS event_title, t.status, o.status AS order_status,
			u.name AS guest_name, t.checked_in_at, v.name AS verified_name
		FROM tickets t JOIN events e ON e.id = t.event_id JOIN orders o ON o.id = t.order_id
		JOIN users u ON u.id = t.owner_id LEFT JOIN users v ON v.id = t.checked_in_by
		WHERE t.code = $1`, code)
}

func (s *Service) Verify(ctx context.Context, staff user.User, eventID, raw string) (Result, error) {
	if err := s.authorize(ctx, staff, eventID); err != nil {
		return Result{}, err
	}
	code := ticket.NormalizeCode(raw)
	res, ticketID, err := s.verify(ctx, staff, eventID, code)
	if err != nil {
		return Result{}, err
	}
	res.TicketNumber = code
	res.Valid = res.Code == Valid
	if code != "" {
		if _, err := s.pool.Exec(ctx, `
			INSERT INTO checkin_attempts (event_id, ticket_id, staff_id, code, result) VALUES ($1, $2, $3, $4, $5)`,
			eventID, ticketID, staff.ID, code, res.Code); err != nil {
			return Result{}, err
		}
	}
	return res, nil
}

func (s *Service) verify(ctx context.Context, staff user.User, eventID, code string) (Result, *string, error) {
	res := Result{VerifiedAt: time.Now()}
	if code == "" {
		res.Code, res.Message = InvalidInput, "Enter or scan a ticket number."
		return res, nil, nil
	}
	t, err := s.find(ctx, code)
	if errors.Is(err, pgx.ErrNoRows) {
		res.Code, res.Message = NotFound, "No ticket has this number."
		return res, nil, nil
	}
	if err != nil {
		return res, nil, err
	}
	if t.EventID != eventID {
		// The guest's name is left out: this ticket may belong to another organizer.
		res.Code, res.Message = WrongEvent, fmt.Sprintf("This ticket is for another event: %s.", t.EventTitle)
		return res, &t.ID, nil
	}

	switch {
	case t.Status == "used":
		s.already(&res, t)
	case t.Status == "void":
		res.Code, res.Message = Void, "This ticket is void. Entry not allowed."
	case t.OrderStatus != "paid":
		res.Code, res.Message = Unpaid, "Ticket found but it is not paid. Entry not allowed."
	default:
		// Claim it. Only one scan can change 'valid' to 'used'; PostgreSQL makes any other
		// scan of the same ticket wait, look again, and match nothing.
		var at time.Time
		err := s.pool.QueryRow(ctx, `
			UPDATE tickets SET status = 'used', checked_in_at = now(), checked_in_by = $2
			WHERE id = $1 AND status = 'valid' RETURNING checked_in_at`, t.ID, staff.ID).Scan(&at)
		switch {
		case err == nil:
			t.VerifiedAt, t.VerifiedName = &at, &staff.Name
			res.Code, res.Message, res.VerifiedAt = Valid, "Ticket is valid. Admission granted!", at
		case errors.Is(err, pgx.ErrNoRows): // lost the race: say who won
			if t, err = s.find(ctx, code); err != nil {
				return res, nil, err
			}
			if t.Status == "used" {
				s.already(&res, t)
			} else {
				res.Code, res.Message = Void, "This ticket is void. Entry not allowed."
			}
		default:
			return res, nil, err
		}
	}
	res.Ticket = &GateTicket{
		TicketNumber: code, GuestName: t.GuestName, EventTitle: t.EventTitle,
		IsVerified: t.VerifiedAt != nil, VerifiedAt: t.VerifiedAt,
	}
	if t.VerifiedName != nil {
		res.Ticket.VerifiedBy = &Verifier{Name: *t.VerifiedName}
	}
	return res, &t.ID, nil
}

func (s *Service) already(res *Result, t record) {
	by, at := "", "an earlier scan"
	if t.VerifiedName != nil {
		by = " by " + *t.VerifiedName
	}
	if t.VerifiedAt != nil {
		at = t.VerifiedAt.In(s.zone).Format("2 Jan, 15:04")
		res.VerifiedAt = *t.VerifiedAt
	}
	res.Code = AlreadyVerified
	res.Message = fmt.Sprintf("Already checked in%s at %s. Entry denied (duplicate).", by, at)
}

func (s *Service) authorize(ctx context.Context, u user.User, eventID string) error {
	ok, err := s.events.CanWorkDoor(ctx, s.pool, u, eventID)
	if err == nil && !ok {
		return httpx.Forbidden("You are not assigned to this event.")
	}
	return err
}

func (s *Service) Recent(ctx context.Context, u user.User, eventID string) ([]Recent, error) {
	if err := s.authorize(ctx, u, eventID); err != nil {
		return nil, err
	}
	return database.Many[Recent](ctx, s.pool, `
		SELECT a.id, a.code, a.result, a.created_at, s.name AS staff_name,
			CASE WHEN a.result <> 'WRONG_EVENT' THEN g.name END AS guest_name
		FROM checkin_attempts a JOIN users s ON s.id = a.staff_id
		LEFT JOIN tickets t ON t.id = a.ticket_id LEFT JOIN users g ON g.id = t.owner_id
		WHERE a.event_id = $1 ORDER BY a.created_at DESC, a.id LIMIT 20`, eventID)
}

func (s *Service) Summary(ctx context.Context, u user.User, eventID string) (Summary, error) {
	if err := s.authorize(ctx, u, eventID); err != nil {
		return Summary{}, err
	}
	return database.One[Summary](ctx, s.pool, `
		SELECT e.sold_count AS sold,
			(SELECT count(*) FROM tickets t WHERE t.event_id = e.id AND t.checked_in_at IS NOT NULL) AS checked_in
		FROM events e WHERE e.id = $1`, eventID)
}
