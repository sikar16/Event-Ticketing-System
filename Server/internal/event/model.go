package event

import "time"

type Status string

const (
	StatusDraft     Status = "draft"
	StatusPublished Status = "published"
	StatusCancelled Status = "cancelled"
)

// Event is the organizer's view.
type Event struct {
	ID            string    `db:"id" json:"id"`
	OrganizerID   string    `db:"organizer_id" json:"-"`
	Title         string    `db:"title" json:"title"`
	Description   string    `db:"description" json:"description"`
	Venue         string    `db:"venue" json:"venue"`
	StartsAt      time.Time `db:"starts_at" json:"starts_at"`
	EndsAt        time.Time `db:"ends_at" json:"ends_at"`
	PriceCents    int64     `db:"price_cents" json:"price_cents"`
	Currency      string    `db:"currency" json:"currency"`
	Capacity      int       `db:"capacity" json:"capacity"`
	SoldCount     int       `db:"sold_count" json:"sold_count"`
	ReservedCount int       `db:"reserved_count" json:"reserved_count"`
	CheckedIn     int       `db:"checked_in" json:"checked_in"`
	Status        Status    `db:"status" json:"status"`
	Art           string    `db:"art" json:"art"` // "pattern-colours", or empty for automatic
	CategoryID    *string   `db:"category_id" json:"category_id"`
	CategoryName  *string   `db:"category_name" json:"category_name"`
	CategoryIcon  *string   `db:"category_icon" json:"category_icon"`
	CreatedAt     time.Time `db:"created_at" json:"created_at"`
}

// Public is what anyone can see. It has no sales figures beyond what is left.
type Public struct {
	ID           string    `db:"id" json:"id"`
	Title        string    `db:"title" json:"title"`
	Description  string    `db:"description" json:"description"`
	Venue        string    `db:"venue" json:"venue"`
	StartsAt     time.Time `db:"starts_at" json:"starts_at"`
	EndsAt       time.Time `db:"ends_at" json:"ends_at"`
	PriceCents   int64     `db:"price_cents" json:"price_cents"`
	Currency     string    `db:"currency" json:"currency"`
	Available    int       `db:"available" json:"available"`
	Organizer    string    `db:"organizer" json:"organizer"`
	Art          string    `db:"art" json:"art"`
	CategoryID   *string   `db:"category_id" json:"category_id"`
	CategoryName *string   `db:"category_name" json:"category_name"`
	CategoryIcon *string   `db:"category_icon" json:"category_icon"`
}

// StaffEvent is an entry in the door staff's event picker.
type StaffEvent struct {
	ID       string    `db:"id" json:"id"`
	Title    string    `db:"title" json:"title"`
	Venue    string    `db:"venue" json:"venue"`
	StartsAt time.Time `db:"starts_at" json:"starts_at"`
	EndsAt   time.Time `db:"ends_at" json:"ends_at"`
	Status   Status    `db:"status" json:"status"`
}

type StaffMember struct {
	ID         string  `db:"id" json:"id"`
	Name       string  `db:"name" json:"name"`
	Email      string  `db:"email" json:"email"`
	Phone      *string `db:"phone" json:"phone"`
	IsActive   bool    `db:"is_active" json:"is_active"`
	EventCount int     `db:"event_count" json:"event_count"`
}

type Input struct {
	Title       string    `json:"title" binding:"required,min=3,max=120"`
	Description string    `json:"description" binding:"max=5000"`
	Venue       string    `json:"venue" binding:"required,min=2,max=160"`
	StartsAt    time.Time `json:"starts_at" binding:"required"`
	EndsAt      time.Time `json:"ends_at" binding:"required"`
	PriceCents  int64     `json:"price_cents" binding:"min=0,max=100000000"`
	Capacity    int       `json:"capacity" binding:"required,min=1,max=100000"`
	Art         string    `json:"art"`
	CategoryID  *string   `json:"category_id" binding:"omitempty,uuid"`
}

type StaffInput struct {
	Name     string `json:"name" binding:"required,min=2,max=80"`
	Email    string `json:"email" binding:"required,email,max=160"`
	Phone    string `json:"phone"`
	Password string `json:"password" binding:"required,min=8,max=72"`
}

// StaffUpdate changes only the fields that are present.
type StaffUpdate struct {
	Name     *string `json:"name" binding:"omitempty,min=2,max=80"`
	Phone    *string `json:"phone"`
	IsActive *bool   `json:"is_active"`
	Password *string `json:"password" binding:"omitempty,min=8,max=72"`
}
