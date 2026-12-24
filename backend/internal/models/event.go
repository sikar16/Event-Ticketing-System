package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type Event struct {
	ID          primitive.ObjectID `json:"id" bson:"_id,omitempty"`
	Title       string             `json:"title" bson:"title"`
	Description string             `json:"description" bson:"description"`
	Date        time.Time          `json:"date" bson:"date"`
	Location    string             `json:"location" bson:"location"`
	Price       float64            `json:"price" bson:"price"`
	TotalSeats  int                `json:"totalSeats" bson:"totalSeats"`
	AvailableSeats int              `json:"availableSeats" bson:"availableSeats"`
	ImageURL    string             `json:"imageUrl" bson:"imageUrl,omitempty"`
	CreatedAt   time.Time          `json:"createdAt" bson:"createdAt"`
	UpdatedAt   time.Time          `json:"updatedAt" bson:"updatedAt"`
}

type CreateEventRequest struct {
	Title       string    `json:"title" binding:"required"`
	Description string    `json:"description" binding:"required"`
	Date        time.Time `json:"date" binding:"required"`
	Location    string    `json:"location" binding:"required"`
	Price       float64   `json:"price" binding:"required"`
	TotalSeats  int       `json:"totalSeats" binding:"required"`
	ImageURL    string    `json:"imageUrl"`
}

type UpdateEventRequest struct {
	Title          *string   `json:"title"`
	Description    *string   `json:"description"`
	Date           *time.Time `json:"date"`
	Location       *string   `json:"location"`
	Price          *float64  `json:"price"`
	TotalSeats     *int      `json:"totalSeats"`
	AvailableSeats *int      `json:"availableSeats"`
	ImageURL       *string   `json:"imageUrl"`
}
