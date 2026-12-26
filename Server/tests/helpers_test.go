// Package tests runs the whole API against a real PostgreSQL database.
package tests

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/stretchr/testify/require"

	"ticker/internal/auth"
	"ticker/internal/config"
	"ticker/internal/platform/database"
	"ticker/internal/server"
	"ticker/internal/user"
)

const (
	secret   = "test-secret-test-secret-test-secret"
	password = "Password123!"
)

var (
	pool   *pgxpool.Pool
	app    *server.Server
	cfg    config.Config
	hashed string
)

func TestMain(m *testing.M) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		fmt.Println("TEST_DATABASE_URL is not set; run the tests with `make test`")
		os.Exit(1)
	}
	slog.SetDefault(slog.New(slog.NewTextHandler(io.Discard, nil)))
	if err := setup(url); err != nil {
		fmt.Println("test setup:", err)
		os.Exit(1)
	}
	code := m.Run()
	pool.Close()
	os.Exit(code)
}

// setup drops and recreates the test database, which must have a name ending in _test.
func setup(url string) error {
	ctx := context.Background()
	c, err := pgx.ParseConfig(url)
	if err != nil {
		return err
	}
	name := c.Database
	if !strings.HasSuffix(name, "_test") {
		return fmt.Errorf("refusing to reset %q: the name must end in _test", name)
	}
	c.Database = "postgres"
	admin, err := pgx.ConnectConfig(ctx, c)
	if err != nil {
		return err
	}
	defer func() { _ = admin.Close(ctx) }()
	quoted := pgx.Identifier{name}.Sanitize()
	for _, sql := range []string{"DROP DATABASE IF EXISTS " + quoted + " WITH (FORCE)", "CREATE DATABASE " + quoted} {
		if _, err := admin.Exec(ctx, sql); err != nil {
			return err
		}
	}
	if err := database.Migrate(url); err != nil {
		return err
	}
	if pool, err = database.Open(ctx, url); err != nil {
		return err
	}
	if hashed, err = user.HashPassword(password); err != nil {
		return err
	}
	cfg = config.Config{
		Env: "test", JWTSecret: secret, AccessTokenTTL: time.Hour, RefreshTokenTTL: time.Hour, OrderHoldTTL: 15 * time.Minute,
		PublicWebURL: "http://web.test", PublicAPIURL: "http://api.test", PaymentProvider: config.ProviderSimulated,
	}
	gin.SetMode(gin.TestMode)
	app, err = server.New(cfg, pool)
	return err
}

// ---- HTTP ----

type response struct {
	Status int
	Body   []byte
}

func (r response) data(t *testing.T, dst any) {
	t.Helper()
	require.Less(t, r.Status, 300, string(r.Body))
	require.NoError(t, json.Unmarshal(r.Body, &struct {
		Data any `json:"data"`
	}{dst}))
}

func (r response) code() string {
	var b struct {
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}
	_ = json.Unmarshal(r.Body, &b)
	return b.Error.Code
}

func send(h http.Handler, method, path, token string, body any, headers ...string) response {
	raw, _ := json.Marshal(body)
	req := httptest.NewRequest(method, path, bytes.NewReader(raw))
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	for i := 0; i+1 < len(headers); i += 2 {
		req.Header.Set(headers[i], headers[i+1])
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, req)
	return response{w.Code, w.Body.Bytes()}
}

func call(method, path, token string, body any, headers ...string) response {
	return send(app.Handler, method, "/api/v1"+path, token, body, headers...)
}

// ---- Factories ----

type account struct{ ID, Email, Token string }

func newUser(t *testing.T, role user.Role, createdBy ...string) account {
	t.Helper()
	var by *string
	if len(createdBy) > 0 {
		by = &createdBy[0]
	}
	u, err := user.Repository{}.Create(context.Background(), pool, user.User{
		Name: "Test " + string(role), Email: uuid.NewString() + "@ticker.test", PasswordHash: hashed, Role: role, CreatedBy: by,
	})
	require.NoError(t, err)
	token, err := auth.NewTokens(secret, time.Hour).Issue(u.ID)
	require.NoError(t, err)
	return account{u.ID, u.Email, token}
}

func eventBody(capacity int, price int64) map[string]any {
	return map[string]any{
		"title": "Test event", "venue": "Test hall", "price_cents": price, "capacity": capacity,
		"starts_at": time.Now().Add(24 * time.Hour), "ends_at": time.Now().Add(27 * time.Hour),
	}
}

func newDraft(t *testing.T, org account, capacity int, price int64) string {
	t.Helper()
	var e struct{ ID string }
	call("POST", "/organizer/events", org.Token, eventBody(capacity, price)).data(t, &e)
	return e.ID
}

func newEvent(t *testing.T, org account, capacity int, price int64) string {
	t.Helper()
	id := newDraft(t, org, capacity, price)
	require.Equal(t, 200, call("POST", "/organizer/events/"+id+"/publish", org.Token, nil).Status)
	return id
}

type orderView struct {
	ID        string
	Status    string
	Reference string
	Quantity  int
}

func placeOrder(buyer account, eventID string, quantity int) response {
	return call("POST", "/orders", buyer.Token, map[string]any{"event_id": eventID, "quantity": quantity},
		"Idempotency-Key", uuid.NewString())
}

func complete(buyer account, orderID, outcome string) response {
	return call("POST", "/payments/simulated/"+orderID+"/complete", buyer.Token, map[string]any{"outcome": outcome})
}

func buy(t *testing.T, buyer account, eventID string, quantity int) orderView {
	t.Helper()
	var o orderView
	placeOrder(buyer, eventID, quantity).data(t, &o)
	complete(buyer, o.ID, "success").data(t, &o)
	require.Equal(t, "paid", o.Status)
	return o
}

func ticketCodes(t *testing.T, buyer account) []string {
	t.Helper()
	var items []struct{ Code string }
	call("GET", "/tickets", buyer.Token, nil).data(t, &items)
	codes := make([]string, len(items))
	for i, it := range items {
		codes[i] = it.Code
	}
	return codes
}

type seats struct{ Capacity, Sold, Reserved, Tickets int }

func seatsOf(t *testing.T, eventID string) seats {
	t.Helper()
	var s seats
	require.NoError(t, pool.QueryRow(context.Background(), `
		SELECT capacity, sold_count, reserved_count, (SELECT count(*) FROM tickets WHERE event_id = e.id)
		FROM events e WHERE id = $1`, eventID).Scan(&s.Capacity, &s.Sold, &s.Reserved, &s.Tickets))
	return s
}

// together starts n calls at the same moment and returns every result.
func together[T any](n int, fn func(i int) T) []T {
	out := make([]T, n)
	gate := make(chan struct{})
	var wg sync.WaitGroup
	for i := range n {
		wg.Go(func() {
			<-gate
			out[i] = fn(i)
		})
	}
	close(gate)
	wg.Wait()
	return out
}
