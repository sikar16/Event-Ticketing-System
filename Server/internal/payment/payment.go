// Package payment defines what the order flow needs from a payment gateway.
package payment

import (
	"context"
	"encoding/json"
)

type Outcome string

const (
	Success   Outcome = "success"
	Failed    Outcome = "failed"
	Cancelled Outcome = "cancelled"
	Expired   Outcome = "expired" // the seat hold ran out; set by our own sweeper
	Pending   Outcome = "pending" // recorded, changes nothing
)

type CheckoutInput struct {
	OrderID         string
	MerchantOrderID string
	EventTitle      string
	Quantity        int
	UnitPriceCents  int64
	TotalCents      int64
	Currency        string
	Phone           string
}

type CheckoutSession struct{ PaymentURL, Reference string }

type Provider interface {
	Name() string
	// RequiresPhone reports whether a checkout is refused without a mobile number.
	RequiresPhone() bool
	CreateCheckout(ctx context.Context, in CheckoutInput) (CheckoutSession, error)
}

// Result is one message about an order's payment, from any source.
type Result struct {
	Provider  string
	Outcome   Outcome
	RawStatus string
	Reference string
	// Nil when the source cannot disagree about the amount (our own sweeper or simulator).
	AmountCents *int64
	Currency    string
	Payload     json.RawMessage
}

// Settler applies a Result to an order. The order package implements it.
type Settler interface {
	ApplyPaymentResult(ctx context.Context, merchantOrderID string, r Result) error
}
