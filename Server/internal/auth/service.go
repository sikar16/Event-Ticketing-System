package auth

import (
	"context"
	"errors"
	"log/slog"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"ticker/internal/platform/database"
	"ticker/internal/platform/httpx"
	"ticker/internal/user"
)

// Two tabs can refresh with the same cookie at the same moment. Within this window a
// rotated token still works; after it, reuse is treated as theft.
const reuseGrace = 10 * time.Second

type Session struct {
	AccessToken  string    `json:"access_token"`
	User         user.User `json:"user"`
	RefreshToken string    `json:"-"`
}

type Service struct {
	pool       *pgxpool.Pool
	users      user.Repository
	tokens     Tokens
	refreshTTL time.Duration
	dummyHash  string
}

func NewService(pool *pgxpool.Pool, tokens Tokens, refreshTTL time.Duration) *Service {
	dummy, _ := user.HashPassword("compared when the email is unknown")
	return &Service{pool: pool, tokens: tokens, refreshTTL: refreshTTL, dummyHash: dummy}
}

type RegisterInput struct {
	Name     string    `json:"name" binding:"required,min=2,max=80"`
	Email    string    `json:"email" binding:"required,email,max=160"`
	Phone    string    `json:"phone"`
	Password string    `json:"password" binding:"required,min=8,max=72"`
	Role     user.Role `json:"role" binding:"required,oneof=attendee organizer"`
}

func (s *Service) Register(ctx context.Context, in RegisterInput) (Session, error) {
	phone, ok := user.NormalizePhone(in.Phone)
	if !ok {
		return Session{}, invalidPhone()
	}
	hash, err := user.HashPassword(in.Password)
	if err != nil {
		return Session{}, err
	}
	u, err := s.users.Create(ctx, s.pool, user.User{
		Name: strings.TrimSpace(in.Name), Email: in.Email, Phone: phone, PasswordHash: hash, Role: in.Role,
	})
	if errors.Is(err, user.ErrEmailTaken) {
		return Session{}, httpx.Invalid(map[string]string{"email": "This email is already registered."})
	}
	if err != nil {
		return Session{}, err
	}
	return s.newSession(ctx, s.pool, u)
}

func (s *Service) Login(ctx context.Context, email, password string) (Session, error) {
	u, err := s.users.ByEmail(ctx, s.pool, strings.TrimSpace(email))
	if err != nil && !user.NotFound(err) {
		return Session{}, err
	}
	hash := u.PasswordHash
	if err != nil {
		hash = s.dummyHash // same work either way, so timing does not reveal which emails exist
	}
	if !user.CheckPassword(hash, password) || err != nil || !u.IsActive {
		return Session{}, httpx.Unauthorized("INVALID_CREDENTIALS", "Email or password is not correct.")
	}
	return s.newSession(ctx, s.pool, u)
}

func (s *Service) Refresh(ctx context.Context, raw string) (Session, error) {
	expired := httpx.Unauthorized("SESSION_EXPIRED", "Please log in again.")
	var out Session
	reused := ""
	err := database.WithTx(ctx, s.pool, func(tx pgx.Tx) error {
		var userID string
		var expiresAt time.Time
		var revokedAt *time.Time
		err := tx.QueryRow(ctx, `
			SELECT user_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE`,
			hashToken(raw)).Scan(&userID, &expiresAt, &revokedAt)
		if errors.Is(err, pgx.ErrNoRows) {
			return expired
		}
		if err != nil {
			return err
		}
		if time.Now().After(expiresAt) {
			return expired
		}
		if revokedAt != nil && time.Since(*revokedAt) > reuseGrace {
			reused = userID
			return expired
		}
		u, err := s.users.ByID(ctx, tx, userID)
		if err != nil {
			return err
		}
		if !u.IsActive {
			return expired
		}
		if _, err := tx.Exec(ctx, `
			UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, now()) WHERE token_hash = $1`,
			hashToken(raw)); err != nil {
			return err
		}
		out, err = s.newSession(ctx, tx, u)
		return err
	})
	if reused != "" {
		slog.WarnContext(ctx, "refresh token reuse, ending all sessions", "user_id", reused)
		if err := s.endSessions(ctx, s.pool, reused); err != nil {
			return Session{}, err
		}
	}
	return out, err
}

// Logout deletes the token instead of revoking it, so the reuse grace cannot revive it.
func (s *Service) Logout(ctx context.Context, raw string) error {
	_, err := s.pool.Exec(ctx, `DELETE FROM refresh_tokens WHERE token_hash = $1`, hashToken(raw))
	return err
}

func (s *Service) UpdateProfile(ctx context.Context, id, name, rawPhone string) (user.User, error) {
	phone, ok := user.NormalizePhone(rawPhone)
	if !ok {
		return user.User{}, invalidPhone()
	}
	return s.users.UpdateProfile(ctx, s.pool, id, strings.TrimSpace(name), phone)
}

// ChangePassword ends every other session and returns a new one for the caller.
func (s *Service) ChangePassword(ctx context.Context, id, current, next string) (Session, error) {
	u, err := s.users.ByID(ctx, s.pool, id)
	if err != nil {
		return Session{}, err
	}
	if !user.CheckPassword(u.PasswordHash, current) {
		return Session{}, httpx.Invalid(map[string]string{"current_password": "This is not your current password."})
	}
	hash, err := user.HashPassword(next)
	if err != nil {
		return Session{}, err
	}
	var out Session
	err = database.WithTx(ctx, s.pool, func(tx pgx.Tx) error {
		if err := s.users.SetPassword(ctx, tx, id, hash); err != nil {
			return err
		}
		if err := s.endSessions(ctx, tx, id); err != nil {
			return err
		}
		out, err = s.newSession(ctx, tx, u)
		return err
	})
	return out, err
}

// Authenticate resolves an access token to an active user.
func (s *Service) Authenticate(ctx context.Context, accessToken string) (user.User, error) {
	denied := httpx.Unauthorized("UNAUTHENTICATED", "Please log in.")
	id, err := s.tokens.Verify(accessToken)
	if err != nil {
		return user.User{}, denied
	}
	u, err := s.users.ByID(ctx, s.pool, id)
	if user.NotFound(err) || (err == nil && !u.IsActive) {
		return user.User{}, denied
	}
	return u, err
}

func (s *Service) newSession(ctx context.Context, q database.Querier, u user.User) (Session, error) {
	access, err := s.tokens.Issue(u.ID)
	if err != nil {
		return Session{}, err
	}
	raw, hash := newRefreshToken()
	if _, err := q.Exec(ctx, `
		INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
		u.ID, hash, time.Now().Add(s.refreshTTL)); err != nil {
		return Session{}, err
	}
	return Session{AccessToken: access, User: u, RefreshToken: raw}, nil
}

func (s *Service) endSessions(ctx context.Context, q database.Querier, userID string) error {
	return EndSessions(ctx, q, userID)
}

// EndSessions removes every refresh token of a user.
func EndSessions(ctx context.Context, q database.Querier, userID string) error {
	_, err := q.Exec(ctx, `DELETE FROM refresh_tokens WHERE user_id = $1`, userID)
	return err
}

func invalidPhone() error {
	return httpx.Invalid(map[string]string{"phone": "Enter an Ethiopian mobile number, such as 0911 234 567."})
}
