package event

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"ticker/internal/auth"
	"ticker/internal/platform/database"
	"ticker/internal/platform/httpx"
	"ticker/internal/user"
)

type Service struct {
	pool  *pgxpool.Pool
	repo  Repository
	users user.Repository
}

func NewService(pool *pgxpool.Pool) *Service { return &Service{pool: pool} }

func notFound(err error) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return httpx.NotFound("Event")
	}
	return err
}

func (s *Service) ListPublic(ctx context.Context, f Filter, p httpx.Page) ([]Public, int, error) {
	return s.repo.ListPublic(ctx, s.pool, f, p)
}

func (s *Service) Public(ctx context.Context, id string) (Public, error) {
	e, err := s.repo.Public(ctx, s.pool, id)
	return e, notFound(err)
}

func (s *Service) ListOwned(ctx context.Context, organizerID string, f Filter, p httpx.Page) ([]Event, int, error) {
	return s.repo.ListOwned(ctx, s.pool, organizerID, f, p)
}

func (s *Service) Owned(ctx context.Context, organizerID, id string) (Event, error) {
	e, err := s.repo.Owned(ctx, s.pool, organizerID, id)
	return e, notFound(err)
}

func (s *Service) Create(ctx context.Context, organizerID string, in Input) (Event, error) {
	if err := clean(&in); err != nil {
		return Event{}, err
	}
	id, err := s.repo.Create(ctx, s.pool, organizerID, in)
	if err != nil {
		return Event{}, err
	}
	return s.Owned(ctx, organizerID, id)
}

func (s *Service) Update(ctx context.Context, organizerID, id string, in Input) (Event, error) {
	if err := clean(&in); err != nil {
		return Event{}, err
	}
	return s.change(ctx, organizerID, id, func(tx pgx.Tx, e Event) error {
		committed := e.SoldCount + e.ReservedCount
		switch {
		case e.Status == StatusCancelled:
			return httpx.Conflict("EVENT_CANCELLED", "A cancelled event cannot be edited.")
		case in.Capacity < committed:
			return &httpx.AppError{Status: 409, Code: "CAPACITY_BELOW_SOLD",
				Message: fmt.Sprintf("%d tickets are already sold or held, so the quantity cannot be lower.", committed),
				Fields:  map[string]string{"capacity": fmt.Sprintf("Must be at least %d.", committed)}}
		case in.PriceCents != e.PriceCents && committed > 0:
			return &httpx.AppError{Status: 409, Code: "PRICE_LOCKED",
				Message: "The price cannot change once tickets are sold or held.",
				Fields:  map[string]string{"price_cents": "Tickets are already sold at the current price."}}
		case e.Status == StatusPublished && time.Now().After(e.StartsAt) &&
			(!in.StartsAt.Equal(e.StartsAt) || !in.EndsAt.Equal(e.EndsAt)):
			return httpx.Conflict("EVENT_STARTED", "The times cannot change after the event has started.")
		}
		return s.repo.Update(ctx, tx, id, in)
	})
}

func (s *Service) Publish(ctx context.Context, organizerID, id string) (Event, error) {
	return s.change(ctx, organizerID, id, func(tx pgx.Tx, e Event) error {
		if e.Status != StatusDraft {
			return httpx.Conflict("NOT_A_DRAFT", "Only a draft can be published.")
		}
		if !e.StartsAt.After(time.Now()) {
			return httpx.Conflict("EVENT_IN_PAST", "Set a start time in the future before publishing.")
		}
		return s.repo.SetStatus(ctx, tx, id, StatusPublished)
	})
}

// Cancel stops sales, voids unused tickets, releases held seats and flags paid orders for refund.
func (s *Service) Cancel(ctx context.Context, organizerID, id string) (Event, error) {
	return s.change(ctx, organizerID, id, func(tx pgx.Tx, e Event) error {
		if e.Status != StatusPublished {
			return httpx.Conflict("NOT_PUBLISHED", "Only a published event can be cancelled.")
		}
		for _, sql := range []string{
			`UPDATE events SET status = 'cancelled', reserved_count = 0, updated_at = now() WHERE id = $1`,
			`UPDATE orders SET status = 'cancelled', updated_at = now() WHERE event_id = $1 AND status = 'pending'`,
			`UPDATE orders SET status = 'refund_required', updated_at = now() WHERE event_id = $1 AND status = 'paid' AND total_cents > 0`,
			`UPDATE tickets SET status = 'void' WHERE event_id = $1 AND status = 'valid'`,
		} {
			if _, err := tx.Exec(ctx, sql, id); err != nil {
				return err
			}
		}
		return nil
	})
}

func (s *Service) Delete(ctx context.Context, organizerID, id string) error {
	return database.WithTx(ctx, s.pool, func(tx pgx.Tx) error {
		e, err := s.repo.LockOwned(ctx, tx, organizerID, id)
		if err != nil {
			return notFound(err)
		}
		if e.Status != StatusDraft {
			return httpx.Conflict("NOT_A_DRAFT", "Only a draft can be deleted. Cancel a published event instead.")
		}
		return s.repo.Delete(ctx, tx, id)
	})
}

// change runs fn with the event row locked and returns the event as it is afterwards.
func (s *Service) change(ctx context.Context, organizerID, id string, fn func(pgx.Tx, Event) error) (Event, error) {
	var out Event
	err := database.WithTx(ctx, s.pool, func(tx pgx.Tx) error {
		e, err := s.repo.LockOwned(ctx, tx, organizerID, id)
		if err != nil {
			return notFound(err)
		}
		if err := fn(tx, e); err != nil {
			return err
		}
		out, err = s.repo.Owned(ctx, tx, organizerID, id)
		return err
	})
	return out, err
}

// artFormat matches the database constraint. The client falls back when it does not know a name.
var artFormat = regexp.MustCompile(`^([a-z]{1,20}-[a-z]{1,20})?$`)

func clean(in *Input) error {
	if !artFormat.MatchString(in.Art) {
		return httpx.Invalid(map[string]string{"art": "Choose a pattern and colours."})
	}
	in.Title, in.Venue = strings.TrimSpace(in.Title), strings.TrimSpace(in.Venue)
	in.Description = strings.TrimSpace(in.Description)
	if !in.EndsAt.After(in.StartsAt) {
		return httpx.Invalid(map[string]string{"ends_at": "The end must be after the start."})
	}
	return nil
}

// ---- Staff ----

func (s *Service) DoorEvents(ctx context.Context, u user.User) ([]StaffEvent, error) {
	return s.repo.DoorEvents(ctx, s.pool, u)
}

func (s *Service) ListStaff(ctx context.Context, organizerID string) ([]StaffMember, error) {
	return s.repo.ListStaff(ctx, s.pool, organizerID)
}

func (s *Service) CreateStaff(ctx context.Context, organizerID string, in StaffInput) (user.User, error) {
	phone, ok := user.NormalizePhone(in.Phone)
	if !ok {
		return user.User{}, invalidPhone()
	}
	hash, err := user.HashPassword(in.Password)
	if err != nil {
		return user.User{}, err
	}
	u, err := s.users.Create(ctx, s.pool, user.User{
		Name: strings.TrimSpace(in.Name), Email: in.Email, Phone: phone,
		PasswordHash: hash, Role: user.RoleStaff, CreatedBy: &organizerID,
	})
	if errors.Is(err, user.ErrEmailTaken) {
		return u, httpx.Invalid(map[string]string{"email": "This email is already registered."})
	}
	return u, err
}

func (s *Service) UpdateStaff(ctx context.Context, organizerID, staffID string, in StaffUpdate) (user.User, error) {
	var out user.User
	err := database.WithTx(ctx, s.pool, func(tx pgx.Tx) error {
		u, err := s.users.StaffOf(ctx, tx, organizerID, staffID)
		if user.NotFound(err) {
			return httpx.NotFound("Staff member")
		}
		if err != nil {
			return err
		}
		if in.Name != nil {
			u.Name = strings.TrimSpace(*in.Name)
		}
		if in.Phone != nil {
			phone, ok := user.NormalizePhone(*in.Phone)
			if !ok {
				return invalidPhone()
			}
			u.Phone = phone
		}
		if in.IsActive != nil {
			u.IsActive = *in.IsActive
		}
		if in.Password != nil {
			if u.PasswordHash, err = user.HashPassword(*in.Password); err != nil {
				return err
			}
		}
		if in.Password != nil || !u.IsActive {
			if err := auth.EndSessions(ctx, tx, u.ID); err != nil {
				return err
			}
		}
		out, err = s.users.UpdateStaff(ctx, tx, u)
		return err
	})
	return out, err
}

func (s *Service) EventStaff(ctx context.Context, organizerID, eventID string) ([]StaffMember, error) {
	if _, err := s.Owned(ctx, organizerID, eventID); err != nil {
		return nil, err
	}
	return s.repo.EventStaff(ctx, s.pool, eventID)
}

func (s *Service) SetEventStaff(ctx context.Context, organizerID, eventID string, ids []string) ([]StaffMember, error) {
	slices.Sort(ids)
	ids = slices.Compact(ids)
	var out []StaffMember
	err := database.WithTx(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := s.repo.LockOwned(ctx, tx, organizerID, eventID); err != nil {
			return notFound(err)
		}
		n, err := s.repo.ReplaceStaff(ctx, tx, organizerID, eventID, ids)
		if err != nil {
			return err
		}
		if n != len(ids) {
			return httpx.NotFound("Staff member")
		}
		out, err = s.repo.EventStaff(ctx, tx, eventID)
		return err
	})
	return out, err
}

func invalidPhone() error {
	return httpx.Invalid(map[string]string{"phone": "Enter an Ethiopian mobile number, such as 0911 234 567."})
}
