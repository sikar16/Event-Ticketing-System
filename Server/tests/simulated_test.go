package tests

import (
	"net/url"
	"testing"

	"github.com/stretchr/testify/require"

	"ticker/internal/payment"
	"ticker/internal/user"
)

// Each prepared phone leads to its own result, and only a success keeps the seats.
func TestPreparedPhones_LeadToTheirOutcome(t *testing.T) {
	t.Parallel()
	var conf struct {
		PaymentMode string              `json:"payment_mode"`
		TestPhones  []payment.TestPhone `json:"test_phones"`
	}
	call("GET", "/config", "", nil).data(t, &conf)
	require.Equal(t, "simulated", conf.PaymentMode)
	require.Len(t, conf.TestPhones, 3)

	want := map[payment.Outcome]string{payment.Success: "paid", payment.Failed: "failed", payment.Cancelled: "cancelled"}
	for _, phone := range conf.TestPhones {
		org, buyer := newUser(t, user.RoleOrganizer), newUser(t, user.RoleAttendee)
		event := newEvent(t, org, 5, 1000)
		var o struct {
			orderView
			PaymentURL string `json:"payment_url"`
		}
		call("POST", "/orders", buyer.Token, map[string]any{"event_id": event, "quantity": 2, "phone": phone.Phone},
			"Idempotency-Key", "prepared-phone").data(t, &o)
		page, err := url.Parse(o.PaymentURL)
		require.NoError(t, err)
		require.Equal(t, string(phone.Outcome), page.Query().Get("outcome"))

		complete(buyer, o.ID, page.Query().Get("outcome")).data(t, &o)
		require.Equal(t, want[phone.Outcome], o.Status)
		sold := 0
		if phone.Outcome == payment.Success {
			sold = 2
		}
		require.Equal(t, seats{Capacity: 5, Sold: sold, Tickets: sold}, seatsOf(t, event))
	}
}
