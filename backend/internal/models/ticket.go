package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type Ticket struct {
	ID          primitive.ObjectID `json:"id" bson:"_id,omitempty"`
	EventID     primitive.ObjectID `json:"eventId" bson:"eventId"`
	UserEmail   string             `json:"userEmail" bson:"userEmail"`
	QRCode      string             `json:"qrCode" bson:"qrCode"`
	Status      string             `json:"status" bson:"status"` // valid, used, cancelled
	PurchasedAt time.Time          `json:"purchasedAt" bson:"purchasedAt"`
	ValidUntil  time.Time          `json:"validUntil" bson:"validUntil"`
	CreatedAt   time.Time          `json:"createdAt" bson:"createdAt"`
}

type CreateTicketRequest struct {
	EventID   string `json:"eventId" binding:"required"`
	UserEmail string `json:"userEmail" binding:"required"`
}

type ValidateTicketRequest struct {
	QRCode string `json:"qrCode" binding:"required"`
}
