package tests

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"

	"github.com/google/uuid"
	"github.com/stretchr/testify/require"

	"ticker/internal/config"
	"ticker/internal/seed"
	"ticker/internal/server"
	"ticker/internal/user"
)

// The full AfroPay path against a stand-in gateway: checkout, forged callback, real callback.
func TestAfropay_CheckoutAndWebhook(t *testing.T) {
	t.Parallel()
	var sent map[string]any
	reject := false
	gateway := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		sent = nil
		_ = json.NewDecoder(r.Body).Decode(&sent)
		if reject {
			_, _ = w.Write([]byte(`{"isSuccess":false,"message":"no"}`))
			return
		}
		_, _ = w.Write([]byte(`{"isSuccess":true,"data":{"paymentUrl":"https://pay.test/1","refrence":"TXN1"}}`))
	}))
	defer gateway.Close()

	c := cfg
	c.PaymentProvider, c.AfropayBaseURL, c.AfropayAPIKey = config.ProviderAfropay, gateway.URL, "key"
	s, err := server.New(c, pool)
	require.NoError(t, err)
	do := func(method, path, token string, body any) response {
		return send(s.Handler, method, "/api/v1"+path, token, body, "Idempotency-Key", uuid.NewString())
	}

	org, buyer := newUser(t, user.RoleOrganizer), newUser(t, user.RoleAttendee)
	event := newEvent(t, org, 5, 12550)
	body := map[string]any{"event_id": event, "quantity": 2, "phone": "0911234567"}
	var o struct {
		orderView
		PaymentURL string `json:"payment_url"`
	}
	do("POST", "/orders", buyer.Token, body).data(t, &o)
	require.Equal(t, "https://pay.test/1", o.PaymentURL)
	require.Equal(t, 251.0, sent["amount"])
	require.Equal(t, "251911234567", sent["phone"])

	noPhone := map[string]any{"event_id": event, "quantity": 1}
	require.Equal(t, 422, do("POST", "/orders", buyer.Token, noPhone).Status, "AfroPay needs a phone")
	require.Equal(t, 2, seatsOf(t, event).Reserved, "a refused order holds nothing")

	hook, err := url.Parse(sent["callbackUrl"].(string))
	require.NoError(t, err)
	path := "/payments/afropay/webhook?" + hook.RawQuery
	status := func() string {
		do("GET", "/orders/"+o.ID, buyer.Token, nil).data(t, &o)
		return o.Status
	}
	paid := map[string]any{"MerchantOrderId": o.Reference, "Status": "SUCCESS", "Amount": 251, "Currency": "ETB", "Refrence": "TXN1"}

	require.Equal(t, 401, do("POST", "/payments/afropay/webhook?order="+o.Reference+"&token=guess", "", paid).Status)
	require.Equal(t, 404, do("POST", "/payments/simulated/"+o.ID+"/complete", buyer.Token, map[string]any{"outcome": "success"}).Status,
		"the simulated page must not exist when a gateway is active")
	require.Equal(t, 200, do("POST", path, "", map[string]any{"Status": "SUCCESS", "Amount": 1}).Status)
	require.Equal(t, "pending", status(), "a wrong amount must not pay the order")
	require.Equal(t, 200, do("POST", path, "", map[string]any{"Status": "PROCESSING"}).Status)
	require.Equal(t, "pending", status())

	require.Equal(t, 200, do("POST", path, "", paid).Status)
	require.Equal(t, "paid", status())
	require.Equal(t, 200, do("POST", path, "", map[string]any{"Status": "FAILED"}).Status)
	require.Equal(t, "paid", status(), "a paid order is never downgraded")
	require.Equal(t, seats{Capacity: 5, Sold: 2, Tickets: 2}, seatsOf(t, event))

	reject = true
	require.Equal(t, "PAYMENT_UNAVAILABLE", do("POST", "/orders", buyer.Token, body).code())
	require.Equal(t, 0, seatsOf(t, event).Reserved, "a gateway failure must release the seats")
}

func TestSeed_IsRepeatableAndConsistent(t *testing.T) {
	t.Parallel()
	require.NoError(t, seed.Run(t.Context(), pool))
	require.NoError(t, seed.Run(t.Context(), pool))
	var broken int
	require.NoError(t, pool.QueryRow(t.Context(), `
		SELECT count(*) FROM events e WHERE sold_count <> (SELECT count(*) FROM tickets WHERE event_id = e.id)
			OR sold_count <> (SELECT COALESCE(sum(quantity), 0) FROM orders WHERE event_id = e.id AND status = 'paid')
			   AND e.status <> 'cancelled'`).Scan(&broken))
	require.Zero(t, broken)

	w := login("staff@ticker.test", seed.Password)
	require.Equal(t, 200, w.Code)
	var s struct {
		Data struct {
			AccessToken string `json:"access_token"`
		} `json:"data"`
	}
	require.NoError(t, json.Unmarshal(w.Body.Bytes(), &s))
	staff := account{Token: s.Data.AccessToken}
	var events []struct{ ID, Title string }
	call("GET", "/staff/events", staff.Token, nil).data(t, &events)
	require.Equal(t, "Addis Jazz Night", events[0].Title)
	require.Equal(t, "VALID", scan(t, staff, events[0].ID, seed.ValidCode).Code)
	require.Equal(t, "ALREADY_VERIFIED", scan(t, staff, events[0].ID, seed.UsedCode).Code)
}
