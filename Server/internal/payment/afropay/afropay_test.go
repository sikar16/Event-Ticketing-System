package afropay

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/stretchr/testify/require"

	"ticker/internal/payment"
)

// Translated from the AfroPay tests of the Debora project.

func TestCreateCheckout_SendsDocumentedRequest(t *testing.T) {
	var got *http.Request
	var body map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got = r
		_ = json.NewDecoder(r.Body).Decode(&body)
		_, _ = w.Write([]byte(`{"isSuccess":true,"data":{"refrence":"TXN123","paymentUrl":"https://pay.test/x"}}`))
	}))
	defer srv.Close()
	p := New(srv.URL, "fake-key", "https://web.test", "https://api.test", NewSigner("s"))
	s, err := p.CreateCheckout(t.Context(), payment.CheckoutInput{
		OrderID: "o1", MerchantOrderID: "unique-order", EventTitle: strings.Repeat("long ", 20), Quantity: 2,
		UnitPriceCents: 12500, TotalCents: 25000, Currency: "ETB", Phone: "251912345678",
	})
	require.NoError(t, err)
	require.Equal(t, payment.CheckoutSession{PaymentURL: "https://pay.test/x", Reference: "TXN123"}, s)
	require.Equal(t, "/api/v1/Transaction/CreateTransaction", got.URL.Path)
	require.Equal(t, "fake-key", got.Header.Get("X-Api-Key"))
	require.Equal(t, 250.0, body["amount"])
	require.Equal(t, "unique-order", body["MerchantOrderId"])
	require.Equal(t, "https://web.test/orders/o1/status", body["complitedUrl"])
	require.LessOrEqual(t, len(body["description"].(string)), 50)
	require.Len(t, body["order"].(map[string]any)["items"], 2)
}

func TestParseCreateResponse(t *testing.T) {
	s, err := parseCreateResponse(200, []byte(`{"data":"https://pay.test/y"}`))
	require.NoError(t, err)
	require.Equal(t, "https://pay.test/y", s.PaymentURL)
	for _, bad := range []string{`{"isSuccess":false,"message":"no"}`, `{"isSuccess":true}`, `<html>`, `[]`} {
		_, err := parseCreateResponse(200, []byte(bad))
		require.Error(t, err, bad)
	}
	_, err = parseCreateResponse(500, []byte(`{"paymentUrl":"https://pay.test"}`))
	require.Error(t, err)
}

func TestParseCallback_AcceptsEverySpelling(t *testing.T) {
	for _, raw := range []string{
		`{"MerchantOrderId":"A","Status":"SUCCESS","Refrence":"R","Amount":250.5,"Currency":"ETB"}`,
		`{"merchantOrderId":"A","status":"SUCCESS","reference":"R","amount":"250.50","currency":"etb"}`,
		`{"merchant_order_id":"A","payment_status":"SUCCESS","provider_reference":"R","amount":250.5,"currency":"ETB"}`,
	} {
		cb, err := parseCallback([]byte(raw))
		require.NoError(t, err)
		require.Equal(t, "A", cb.MerchantOrderID)
		require.Equal(t, "R", cb.Reference)
		require.Equal(t, int64(25050), *cb.AmountCents)
		require.Equal(t, "ETB", cb.Currency)
	}
	for _, raw := range []string{`{}`, `[]`, `{"status":"SUCCESS","amount":"abc"}`} {
		_, err := parseCallback([]byte(raw))
		require.Error(t, err, raw)
	}
}

func TestMapStatus(t *testing.T) {
	for raw, want := range map[string]payment.Outcome{
		"SUCCESS": payment.Success, "success ": payment.Success, "FAILED": payment.Failed, "CANCELED": payment.Cancelled,
		"CANCELLED": payment.Cancelled, "EXPIRED": payment.Cancelled, "UNAUTHORIZED": payment.Cancelled,
		"PENDING": payment.Pending, "PROCESSING": payment.Pending, "SOMETHING_NEW": payment.Pending,
	} {
		require.Equal(t, want, mapStatus(raw), raw)
	}
}

func TestSigner(t *testing.T) {
	s := NewSigner("secret")
	require.True(t, s.Valid("A", s.Sign("A")))
	require.False(t, s.Valid("B", s.Sign("A")))
	require.False(t, s.Valid("A", ""))
	require.False(t, s.Valid("A", NewSigner("other").Sign("A")))
}
