// Package order reserves seats, settles payments and issues tickets.
package order

import (
	"time"

	"github.com/google/uuid"
)

const (
	MaxPerPerson           = 10 // tickets one attendee can hold for one event
	merchantOrderIDMaxSize = 36 // AfroPay rejects longer ids
)

type Status string

const (
	StatusPending        Status = "pending"
	StatusPaid           Status = "paid"
	StatusFailed         Status = "failed"
	StatusCancelled      Status = "cancelled"
	StatusExpired        Status = "expired"
	StatusRefundRequired Status = "refund_required"
)

type Order struct {
	ID              string     `db:"id" json:"id"`
	MerchantOrderID string     `db:"merchant_order_id" json:"reference"`
	UserID          string     `db:"user_id" json:"-"`
	EventID         string     `db:"event_id" json:"event_id"`
	EventTitle      string     `db:"event_title" json:"event_title"`
	EventStartsAt   time.Time  `db:"event_starts_at" json:"event_starts_at"`
	EventArt        string     `db:"event_art" json:"event_art"`
	Quantity        int        `db:"quantity" json:"quantity"`
	UnitPriceCents  int64      `db:"unit_price_cents" json:"unit_price_cents"`
	TotalCents      int64      `db:"total_cents" json:"total_cents"`
	Currency        string     `db:"currency" json:"currency"`
	Status          Status     `db:"status" json:"status"`
	Provider        string     `db:"payment_provider" json:"payment_provider"`
	PaymentURL      *string    `db:"payment_url" json:"payment_url"`
	ExpiresAt       time.Time  `db:"expires_at" json:"expires_at"`
	PaidAt          *time.Time `db:"paid_at" json:"paid_at"`
	CreatedAt       time.Time  `db:"created_at" json:"created_at"`
}

// Sale is an order as the event's organizer sees it.
type Sale struct {
	ID         string    `db:"id" json:"id"`
	Reference  string    `db:"merchant_order_id" json:"reference"`
	EventID    string    `db:"event_id" json:"event_id"`
	EventTitle string    `db:"event_title" json:"event_title"`
	BuyerName  string    `db:"buyer_name" json:"buyer_name"`
	BuyerEmail string    `db:"buyer_email" json:"buyer_email"`
	Quantity   int       `db:"quantity" json:"quantity"`
	TotalCents int64     `db:"total_cents" json:"total_cents"`
	Currency   string    `db:"currency" json:"currency"`
	Status     Status    `db:"status" json:"status"`
	CreatedAt  time.Time `db:"created_at" json:"created_at"`
}

type CreateInput struct {
	EventID  string `json:"event_id" binding:"required,uuid"`
	Quantity int    `json:"quantity" binding:"required,min=1,max=10"`
	Phone    string `json:"phone"`
}

func newMerchantOrderID() string {
	id := uuid.New()
	const hex = "0123456789abcdef"
	out := []byte("TK")
	for _, b := range id {
		out = append(out, hex[b>>4], hex[b&15])
	}
	return string(out[:min(len(out), merchantOrderIDMaxSize)])
}
