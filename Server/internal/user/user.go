// Package user holds accounts: attendees, organizers and door staff.
package user

import (
	"context"
	"errors"
	"regexp"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"

	"ticker/internal/platform/database"
)

type Role string

const (
	RoleAttendee  Role = "attendee"
	RoleOrganizer Role = "organizer"
	RoleStaff     Role = "staff"
)

type User struct {
	ID           string    `db:"id" json:"id"`
	Name         string    `db:"name" json:"name"`
	Email        string    `db:"email" json:"email"`
	Phone        *string   `db:"phone" json:"phone"`
	PasswordHash string    `db:"password_hash" json:"-"`
	Role         Role      `db:"role" json:"role"`
	CreatedBy    *string   `db:"created_by" json:"-"`
	IsActive     bool      `db:"is_active" json:"is_active"`
	CreatedAt    time.Time `db:"created_at" json:"created_at"`
}

const columns = `id, name, email, phone, password_hash, role, created_by, is_active, created_at`

var ErrEmailTaken = errors.New("email is already registered")

type Repository struct{}

func (Repository) Create(ctx context.Context, q database.Querier, u User) (User, error) {
	out, err := database.One[User](ctx, q, `
		INSERT INTO users (name, email, phone, password_hash, role, created_by)
		VALUES ($1, $2, $3, $4, $5, $6) RETURNING `+columns,
		u.Name, u.Email, u.Phone, u.PasswordHash, u.Role, u.CreatedBy)
	if database.IsUniqueViolation(err) {
		return User{}, ErrEmailTaken
	}
	return out, err
}

func (Repository) ByEmail(ctx context.Context, q database.Querier, email string) (User, error) {
	return database.One[User](ctx, q, `SELECT `+columns+` FROM users WHERE email = $1`, email)
}

func (Repository) ByID(ctx context.Context, q database.Querier, id string) (User, error) {
	return database.One[User](ctx, q, `SELECT `+columns+` FROM users WHERE id = $1`, id)
}

func (Repository) UpdateProfile(ctx context.Context, q database.Querier, id, name string, phone *string) (User, error) {
	return database.One[User](ctx, q, `
		UPDATE users SET name = $2, phone = $3, updated_at = now() WHERE id = $1 RETURNING `+columns, id, name, phone)
}

func (Repository) SetPassword(ctx context.Context, q database.Querier, id, hash string) error {
	_, err := q.Exec(ctx, `UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1`, id, hash)
	return err
}

// StaffOf returns a staff account only when the given organizer created it.
func (Repository) StaffOf(ctx context.Context, q database.Querier, organizerID, staffID string) (User, error) {
	return database.One[User](ctx, q, `
		SELECT `+columns+` FROM users WHERE id = $1 AND created_by = $2 AND role = 'staff'`, staffID, organizerID)
}

func (Repository) UpdateStaff(ctx context.Context, q database.Querier, u User) (User, error) {
	return database.One[User](ctx, q, `
		UPDATE users SET name = $3, phone = $4, is_active = $5, password_hash = $6, updated_at = now()
		WHERE id = $1 AND created_by = $2 AND role = 'staff' RETURNING `+columns,
		u.ID, u.CreatedBy, u.Name, u.Phone, u.IsActive, u.PasswordHash)
}

func NotFound(err error) bool { return errors.Is(err, pgx.ErrNoRows) }

func HashPassword(password string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost+1)
	return string(b), err
}

func CheckPassword(hash, password string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)) == nil
}

var ethiopianMobile = regexp.MustCompile(`^(?:\+?251|0)?([79]\d{8})$`)

// NormalizePhone turns 09…, 9…, +2519… into 2519XXXXXXXX, the form AfroPay needs.
// An empty string is allowed and gives nil.
func NormalizePhone(raw string) (*string, bool) {
	clean := strings.NewReplacer(" ", "", "-", "", "(", "", ")", "").Replace(raw)
	if clean == "" {
		return nil, true
	}
	m := ethiopianMobile.FindStringSubmatch(clean)
	if m == nil {
		return nil, false
	}
	phone := "251" + m[1]
	return &phone, true
}
