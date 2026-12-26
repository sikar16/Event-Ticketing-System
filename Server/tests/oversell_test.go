package tests

import (
	"context"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/stretchr/testify/require"

	"ticker/internal/payment"
	"ticker/internal/user"
)

// Rule 1: tickets are never oversold.

func TestConcurrentOrders_NeverExceedCapacity(t *testing.T) {
	t.Parallel()
	org := newUser(t, user.RoleOrganizer)
	event := newEvent(t, org, 20, 10000)
	buyers := make([]account, 40)
	for i := range buyers {
		buyers[i] = newUser(t, user.RoleAttendee)
	}
	results := together(200, func(i int) response { return placeOrder(buyers[i%len(buyers)], event, 1) })

	created, soldOut := 0, 0
	for _, r := range results {
		switch {
		case r.Status == 201:
			created++
		case r.code() == "SOLD_OUT":
			soldOut++
		default:
			t.Fatalf("unexpected answer %d %s", r.Status, r.Body)
		}
	}
	require.Equal(t, 20, created)
	require.Equal(t, 180, soldOut)
	require.Equal(t, seats{Capacity: 20, Reserved: 20}, seatsOf(t, event))
}

func TestMixedQuantitiesAndOutcomes_NeverExceedCapacity(t *testing.T) {
	t.Parallel()
	org := newUser(t, user.RoleOrganizer)
	event := newEvent(t, org, 25, 10000)
	buyers := make([]account, 60)
	for i := range buyers {
		buyers[i] = newUser(t, user.RoleAttendee)
	}
	// Buying, paying and declining all happen at once, so seats are taken and released together.
	paid := together(len(buyers), func(i int) int {
		r := placeOrder(buyers[i], event, i%4+1)
		if r.Status != 201 {
			return 0
		}
		var o orderView
		r.data(t, &o)
		if i%3 == 0 {
			complete(buyers[i], o.ID, "failed")
			return 0
		}
		complete(buyers[i], o.ID, "success")
		return o.Quantity
	})
	total := 0
	for _, n := range paid {
		total += n
	}
	s := seatsOf(t, event)
	require.LessOrEqual(t, s.Sold, 25)
	require.Equal(t, seats{Capacity: 25, Sold: total, Reserved: 0, Tickets: total}, s)
}

func TestDeclinedPayment_ReleasesSeats(t *testing.T) {
	t.Parallel()
	org, first, second := newUser(t, user.RoleOrganizer), newUser(t, user.RoleAttendee), newUser(t, user.RoleAttendee)
	event := newEvent(t, org, 2, 10000)
	var o orderView
	placeOrder(first, event, 2).data(t, &o)
	require.Equal(t, "SOLD_OUT", placeOrder(second, event, 1).code())
	complete(first, o.ID, "failed").data(t, &o)
	require.Equal(t, "failed", o.Status)
	require.Empty(t, ticketCodes(t, first))
	buy(t, second, event, 2)
	require.Equal(t, seats{Capacity: 2, Sold: 2, Tickets: 2}, seatsOf(t, event))
}

func TestExpiredHold_ReleasesSeats(t *testing.T) {
	t.Parallel()
	org, buyer := newUser(t, user.RoleOrganizer), newUser(t, user.RoleAttendee)
	event := newEvent(t, org, 1, 10000)
	var o orderView
	placeOrder(buyer, event, 1).data(t, &o)
	expire(t, o.ID)
	call("GET", "/orders/"+o.ID, buyer.Token, nil).data(t, &o)
	require.Equal(t, "expired", o.Status)
	require.Equal(t, seats{Capacity: 1}, seatsOf(t, event))
}

func TestDuplicateSuccess_IssuesTicketsOnce(t *testing.T) {
	t.Parallel()
	org, buyer := newUser(t, user.RoleOrganizer), newUser(t, user.RoleAttendee)
	event := newEvent(t, org, 10, 10000)
	var o orderView
	placeOrder(buyer, event, 3).data(t, &o)
	for _, err := range together(10, func(int) error { return paySuccess(o.Reference) }) {
		require.NoError(t, err)
	}
	require.Equal(t, seats{Capacity: 10, Sold: 3, Tickets: 3}, seatsOf(t, event))
}

func TestLatePayment(t *testing.T) {
	t.Parallel()
	org, late, other := newUser(t, user.RoleOrganizer), newUser(t, user.RoleAttendee), newUser(t, user.RoleAttendee)

	t.Run("seats still free: the order is honoured", func(t *testing.T) {
		event := newEvent(t, org, 1, 10000)
		var o orderView
		placeOrder(late, event, 1).data(t, &o)
		expire(t, o.ID)
		require.NoError(t, paySuccess(o.Reference))
		call("GET", "/orders/"+o.ID, late.Token, nil).data(t, &o)
		require.Equal(t, "paid", o.Status)
		require.Equal(t, seats{Capacity: 1, Sold: 1, Tickets: 1}, seatsOf(t, event))
	})
	t.Run("seats gone: refund instead of overselling", func(t *testing.T) {
		event := newEvent(t, org, 1, 10000)
		var o orderView
		placeOrder(late, event, 1).data(t, &o)
		expire(t, o.ID)
		buy(t, other, event, 1)
		require.NoError(t, paySuccess(o.Reference))
		call("GET", "/orders/"+o.ID, late.Token, nil).data(t, &o)
		require.Equal(t, "refund_required", o.Status)
		require.Equal(t, seats{Capacity: 1, Sold: 1, Tickets: 1}, seatsOf(t, event))
	})
}

func TestIdempotencyKey_ReturnsSameOrder(t *testing.T) {
	t.Parallel()
	org, buyer := newUser(t, user.RoleOrganizer), newUser(t, user.RoleAttendee)
	event := newEvent(t, org, 2, 10000) // one order takes every seat, the hardest case
	key := uuid.NewString()
	body := map[string]any{"event_id": event, "quantity": 2}
	ids := map[string]bool{}
	for _, r := range together(10, func(int) response {
		return call("POST", "/orders", buyer.Token, body, "Idempotency-Key", key)
	}) {
		var o orderView
		r.data(t, &o)
		ids[o.ID] = true
	}
	require.Len(t, ids, 1)
	require.Equal(t, 2, seatsOf(t, event).Reserved)

	body["quantity"] = 1
	require.Equal(t, "IDEMPOTENCY_KEY_REUSED", call("POST", "/orders", buyer.Token, body, "Idempotency-Key", key).code())
}

func TestOnePersonCannotTakeMoreThanTheLimit(t *testing.T) {
	t.Parallel()
	org, buyer := newUser(t, user.RoleOrganizer), newUser(t, user.RoleAttendee)
	event := newEvent(t, org, 100, 10000)
	created := 0
	for _, r := range together(8, func(int) response { return placeOrder(buyer, event, 3) }) {
		if r.Status == 201 {
			created++
		} else {
			require.Equal(t, "TICKET_LIMIT_REACHED", r.code())
		}
	}
	require.Equal(t, 3, created)
	require.Equal(t, 9, seatsOf(t, event).Reserved)
}

func TestEditCannotBreakSoldTickets(t *testing.T) {
	t.Parallel()
	org, buyer := newUser(t, user.RoleOrganizer), newUser(t, user.RoleAttendee)
	event := newEvent(t, org, 10, 10000)
	buy(t, buyer, event, 3)
	require.Equal(t, "CAPACITY_BELOW_SOLD", call("PATCH", "/organizer/events/"+event, org.Token, eventBody(2, 10000)).code())
	require.Equal(t, "PRICE_LOCKED", call("PATCH", "/organizer/events/"+event, org.Token, eventBody(10, 500)).code())
	require.Equal(t, 200, call("PATCH", "/organizer/events/"+event, org.Token, eventBody(3, 10000)).Status)
}

func TestFreeEvent_IssuesTicketsAtOnce(t *testing.T) {
	t.Parallel()
	org, buyer := newUser(t, user.RoleOrganizer), newUser(t, user.RoleAttendee)
	event := newEvent(t, org, 5, 0)
	var o orderView
	placeOrder(buyer, event, 2).data(t, &o)
	require.Equal(t, "paid", o.Status)
	require.Len(t, ticketCodes(t, buyer), 2)
}

func TestCancelEvent_VoidsTicketsAndReleasesHolds(t *testing.T) {
	t.Parallel()
	org, buyer, pending := newUser(t, user.RoleOrganizer), newUser(t, user.RoleAttendee), newUser(t, user.RoleAttendee)
	event := newEvent(t, org, 5, 10000)
	paid := buy(t, buyer, event, 2)
	var held orderView
	placeOrder(pending, event, 1).data(t, &held)
	require.Equal(t, 200, call("POST", "/organizer/events/"+event+"/cancel", org.Token, nil).Status)

	call("GET", "/orders/"+paid.ID, buyer.Token, nil).data(t, &paid)
	require.Equal(t, "refund_required", paid.Status)
	require.Equal(t, 0, seatsOf(t, event).Reserved)
	// The held order's payment arrives after the cancellation.
	require.NoError(t, paySuccess(held.Reference))
	call("GET", "/orders/"+held.ID, pending.Token, nil).data(t, &held)
	require.Equal(t, "refund_required", held.Status)
	require.Equal(t, "NOT_FOUND", placeOrder(buyer, event, 1).code())
}

func paySuccess(reference string) error {
	return app.Orders.ApplyPaymentResult(context.Background(), reference,
		payment.Result{Provider: "test", Outcome: payment.Success, RawStatus: "SUCCESS"})
}

func expire(t *testing.T, orderID string) {
	t.Helper()
	_, err := pool.Exec(context.Background(), `UPDATE orders SET expires_at = now() - interval '1 minute' WHERE id = $1`, orderID)
	require.NoError(t, err)
	_, err = app.Orders.ExpireOverdue(context.Background(), time.Now())
	require.NoError(t, err)
}
