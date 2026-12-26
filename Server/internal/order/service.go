package order

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"ticker/internal/payment"
	"ticker/internal/platform/database"
	"ticker/internal/platform/httpx"
	"ticker/internal/ticket"
	"ticker/internal/user"
)

type Service struct {
	pool     *pgxpool.Pool
	repo     Repository
	provider payment.Provider
	holdTTL  time.Duration
}

func NewService(pool *pgxpool.Pool, provider payment.Provider, holdTTL time.Duration) *Service {
	return &Service{pool: pool, provider: provider, holdTTL: holdTTL}
}

// Create holds seats and starts a payment. Repeating a call with the same key returns the
// first order, so a double click never holds seats twice.
func (s *Service) Create(ctx context.Context, buyer user.User, in CreateInput, key string) (Order, error) {
	if prev, err := s.repo.ByKey(ctx, s.pool, buyer.ID, key); err == nil {
		return replay(prev, in)
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return Order{}, err
	}
	phone, ok := user.NormalizePhone(in.Phone)
	if !ok {
		return Order{}, httpx.Invalid(map[string]string{"phone": "Enter an Ethiopian mobile number, such as 0911 234 567."})
	}
	if phone == nil {
		phone = buyer.Phone
	}

	o, err := s.reserve(ctx, buyer, in, key, phone != nil)
	if err != nil {
		// A request with the same key may have won the race: it shows up as a duplicate key,
		// or as "sold out" when that very order took the last seats. Its order is the answer.
		if prev, findErr := s.repo.ByKey(ctx, s.pool, buyer.ID, key); findErr == nil {
			return replay(prev, in)
		}
	}
	if err != nil || o.Status == StatusPaid {
		return o, err
	}

	// The gateway is called with no transaction open. From here on a disconnecting client
	// must not leave the order half done, so its cancellation is ignored.
	ctx = context.WithoutCancel(ctx)
	checkout := payment.CheckoutInput{
		OrderID: o.ID, MerchantOrderID: o.MerchantOrderID, EventTitle: o.EventTitle, Quantity: o.Quantity,
		UnitPriceCents: o.UnitPriceCents, TotalCents: o.TotalCents, Currency: o.Currency,
	}
	if phone != nil {
		checkout.Phone = *phone
	}
	session, err := s.provider.CreateCheckout(ctx, checkout)
	if err != nil {
		slog.ErrorContext(ctx, "create checkout", "error", err, "order", o.MerchantOrderID)
		if err := s.ApplyPaymentResult(ctx, o.MerchantOrderID, payment.Result{
			Provider: s.provider.Name(), Outcome: payment.Failed, RawStatus: "CHECKOUT_ERROR",
		}); err != nil {
			return Order{}, err
		}
		return Order{}, httpx.NewError(502, "PAYMENT_UNAVAILABLE", "The payment service did not respond. You were not charged. Please try again.")
	}
	if err := s.repo.SetCheckout(ctx, s.pool, o.ID, session.PaymentURL, session.Reference); err != nil {
		return Order{}, err
	}
	return s.repo.Owned(ctx, s.pool, buyer.ID, o.ID)
}

func replay(prev Order, in CreateInput) (Order, error) {
	if prev.EventID != in.EventID || prev.Quantity != in.Quantity {
		return Order{}, httpx.Conflict("IDEMPOTENCY_KEY_REUSED", "This request key was used for a different order.")
	}
	return prev, nil
}

func (s *Service) reserve(ctx context.Context, buyer user.User, in CreateInput, key string, hasPhone bool) (Order, error) {
	var out Order
	err := database.WithTx(ctx, s.pool, func(tx pgx.Tx) error {
		r, err := s.repo.Reserve(ctx, tx, in.EventID, in.Quantity)
		if errors.Is(err, pgx.ErrNoRows) {
			return s.whyNot(ctx, tx, in)
		}
		if err != nil {
			return err
		}
		// Reserve holds the event row lock, so this count cannot race another order of the same person.
		held, err := s.repo.HeldBy(ctx, tx, buyer.ID, in.EventID)
		if err != nil {
			return err
		}
		if held+in.Quantity > MaxPerPerson {
			return httpx.Conflict("TICKET_LIMIT_REACHED",
				fmt.Sprintf("One person can hold %d tickets per event. You already have %d.", MaxPerPerson, held))
		}
		o := Order{
			MerchantOrderID: newMerchantOrderID(), UserID: buyer.ID, EventID: in.EventID, Quantity: in.Quantity,
			UnitPriceCents: r.PriceCents, TotalCents: r.PriceCents * int64(in.Quantity), Currency: r.Currency,
			Provider: s.provider.Name(), ExpiresAt: time.Now().Add(s.holdTTL),
		}
		if o.TotalCents == 0 {
			o.Provider = "free"
		} else if !hasPhone && s.provider.RequiresPhone() {
			return httpx.Invalid(map[string]string{"phone": "Enter the mobile number you will pay with."})
		}
		id, err := s.repo.Insert(ctx, tx, o, key)
		if err != nil {
			return err
		}
		if o.TotalCents == 0 {
			if err := s.settle(ctx, tx, o.MerchantOrderID, payment.Result{Provider: "free", Outcome: payment.Success, RawStatus: "FREE"}); err != nil {
				return err
			}
		}
		out, err = s.repo.Owned(ctx, tx, buyer.ID, id)
		return err
	})
	return out, err
}

// whyNot explains a refused reservation.
func (s *Service) whyNot(ctx context.Context, tx pgx.Tx, in CreateInput) error {
	var open bool
	var left int
	err := tx.QueryRow(ctx, `
		SELECT ends_at > now(), capacity - sold_count - reserved_count
		FROM events WHERE id = $1 AND status = 'published'`, in.EventID).Scan(&open, &left)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return httpx.NotFound("Event")
	case err != nil:
		return err
	case !open:
		return httpx.Conflict("SALES_CLOSED", "This event has ended.")
	case left <= 0:
		return httpx.Conflict("SOLD_OUT", "This event is sold out.")
	case left == 1:
		return httpx.Conflict("SOLD_OUT", "Only 1 ticket is left.")
	default:
		return httpx.Conflict("SOLD_OUT", fmt.Sprintf("Only %d tickets are left.", left))
	}
}

// ApplyPaymentResult is the only way an order leaves "pending". The webhook, the simulated
// page, the buyer's cancel button and the expiry sweeper all come through here.
func (s *Service) ApplyPaymentResult(ctx context.Context, merchantOrderID string, r payment.Result) error {
	return database.WithTx(ctx, s.pool, func(tx pgx.Tx) error {
		return s.settle(ctx, tx, merchantOrderID, r)
	})
}

type lockedOrder struct {
	ID         string `db:"id"`
	UserID     string `db:"user_id"`
	EventID    string `db:"event_id"`
	Quantity   int    `db:"quantity"`
	TotalCents int64  `db:"total_cents"`
	Currency   string `db:"currency"`
	Status     Status `db:"status"`
}

func (s *Service) settle(ctx context.Context, tx pgx.Tx, merchantOrderID string, r payment.Result) error {
	// Lock the event, then the order. Every writer uses this order, so they cannot deadlock.
	if _, err := tx.Exec(ctx, `
		SELECT 1 FROM events WHERE id = (SELECT event_id FROM orders WHERE merchant_order_id = $1)
		FOR NO KEY UPDATE`, merchantOrderID); err != nil {
		return err
	}
	o, err := database.One[lockedOrder](ctx, tx, `
		SELECT id, user_id, event_id, quantity, total_cents, currency, status FROM orders
		WHERE merchant_order_id = $1 FOR NO KEY UPDATE`, merchantOrderID)
	if errors.Is(err, pgx.ErrNoRows) {
		return httpx.NotFound("Order")
	}
	if err != nil {
		return err
	}
	if err := recordPaymentEvent(ctx, tx, o.ID, r); err != nil {
		return err
	}

	if r.Outcome == payment.Success {
		if (r.AmountCents != nil && *r.AmountCents != o.TotalCents) || (r.Currency != "" && r.Currency != o.Currency) {
			slog.ErrorContext(ctx, "payment does not match order, ignored", "order", merchantOrderID,
				"expected_cents", o.TotalCents, "got_cents", r.AmountCents, "currency", r.Currency)
			return nil
		}
	}

	switch {
	case r.Outcome == payment.Pending, o.Status == StatusPaid, o.Status == StatusRefundRequired:
		return nil // nothing to do, or already final
	case r.Outcome == payment.Success:
		return s.settlePaid(ctx, tx, o)
	case o.Status == StatusPending:
		if _, err := tx.Exec(ctx, `
			UPDATE events SET reserved_count = reserved_count - $2, updated_at = now() WHERE id = $1`,
			o.EventID, o.Quantity); err != nil {
			return err
		}
		return s.repo.SetStatus(ctx, tx, o.ID, map[payment.Outcome]Status{
			payment.Failed: StatusFailed, payment.Cancelled: StatusCancelled, payment.Expired: StatusExpired,
		}[r.Outcome])
	default:
		return nil // a second failure for an order that already failed
	}
}

// settlePaid turns held seats into sold ones. If the hold is already gone (a late payment),
// it takes seats only when some are free, and otherwise flags the order for a refund.
func (s *Service) settlePaid(ctx context.Context, tx pgx.Tx, o lockedOrder) error {
	released := 0
	if o.Status == StatusPending {
		released = o.Quantity
	}
	tag, err := tx.Exec(ctx, `
		UPDATE events SET reserved_count = reserved_count - $3, sold_count = sold_count + $2, updated_at = now()
		WHERE id = $1 AND status = 'published' AND sold_count + reserved_count - $3 + $2 <= capacity`,
		o.EventID, o.Quantity, released)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		slog.WarnContext(ctx, "paid after the seats were gone, refund required", "order_id", o.ID)
		return s.repo.SetStatus(ctx, tx, o.ID, StatusRefundRequired)
	}
	if err := s.repo.SetStatus(ctx, tx, o.ID, StatusPaid); err != nil {
		return err
	}
	return ticket.Issue(ctx, tx, o.ID, o.EventID, o.UserID, o.Quantity)
}

func recordPaymentEvent(ctx context.Context, tx pgx.Tx, orderID string, r payment.Result) error {
	payload := r.Payload
	if len(payload) == 0 {
		payload = json.RawMessage(`{}`)
	}
	_, err := tx.Exec(ctx, `
		INSERT INTO payment_events (order_id, provider, status, reference, payload)
		VALUES ($1, $2, $3, NULLIF($4, ''), $5)`, orderID, r.Provider, r.RawStatus, r.Reference, string(payload))
	return err
}

func (s *Service) Owned(ctx context.Context, userID, id string) (Order, error) {
	o, err := s.repo.Owned(ctx, s.pool, userID, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return o, httpx.NotFound("Order")
	}
	return o, err
}

func (s *Service) ListOwned(ctx context.Context, userID string, p httpx.Page) ([]Order, int, error) {
	return s.repo.ListOwned(ctx, s.pool, userID, p)
}

func (s *Service) Sales(ctx context.Context, organizerID string, f SaleFilter, p httpx.Page) ([]Sale, int, error) {
	return s.repo.Sales(ctx, s.pool, organizerID, f, p)
}

// Finish settles the caller's own pending order: the cancel button or the simulated page.
func (s *Service) Finish(ctx context.Context, userID, id string, r payment.Result) (Order, error) {
	o, err := s.Owned(ctx, userID, id)
	if err != nil {
		return o, err
	}
	if o.Status != StatusPending {
		return o, httpx.Conflict("ORDER_NOT_PENDING", "This order is no longer waiting for payment.")
	}
	if err := s.ApplyPaymentResult(ctx, o.MerchantOrderID, r); err != nil {
		return o, err
	}
	return s.Owned(ctx, userID, id)
}

// ExpireOverdue releases seats whose hold ran out before now.
func (s *Service) ExpireOverdue(ctx context.Context, now time.Time) (int, error) {
	ids, err := s.repo.Overdue(ctx, s.pool, now)
	if err != nil {
		return 0, err
	}
	for _, id := range ids {
		// Settling locks and checks the order again, so several API instances can sweep at once.
		if err := s.ApplyPaymentResult(ctx, id, payment.Result{
			Provider: "system", Outcome: payment.Expired, RawStatus: "HOLD_EXPIRED",
		}); err != nil {
			return 0, err
		}
	}
	return len(ids), nil
}

func (s *Service) RunSweeper(ctx context.Context, every time.Duration) {
	t := time.NewTicker(every)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			if n, err := s.ExpireOverdue(ctx, time.Now()); err != nil && ctx.Err() == nil {
				slog.ErrorContext(ctx, "expire orders", "error", err)
			} else if n > 0 {
				slog.InfoContext(ctx, "expired orders", "count", n)
			}
		}
	}
}
