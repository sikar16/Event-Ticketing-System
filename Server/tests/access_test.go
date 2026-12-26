package tests

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/stretchr/testify/require"

	"ticker/internal/user"
)

// Rule 3: people can see and change only what they are allowed to.

func TestAccessMatrix(t *testing.T) {
	t.Parallel()
	orgA, orgB := newUser(t, user.RoleOrganizer), newUser(t, user.RoleOrganizer)
	owner, stranger := newUser(t, user.RoleAttendee), newUser(t, user.RoleAttendee)
	assigned, unassigned := newUser(t, user.RoleStaff, orgA.ID), newUser(t, user.RoleStaff, orgA.ID)
	event := newEvent(t, orgA, 50, 10000)
	assign(t, orgA, event, assigned)
	order := buy(t, owner, event, 1)
	var pending orderView
	placeOrder(owner, event, 1).data(t, &pending)
	var tickets []struct{ ID string }
	call("GET", "/tickets", owner.Token, nil).data(t, &tickets)

	ev := "/organizer/events/" + event
	anon := account{}
	who := []struct {
		name string
		account
	}{{"anonymous", anon}, {"owner", owner}, {"stranger", stranger}, {"organizer A", orgA}, {"organizer B", orgB},
		{"assigned staff", assigned}, {"unassigned staff", unassigned}}

	rows := []struct {
		method, path string
		body         any
		want         [7]int // in the order of `who`
	}{
		// Only the buyer reaches an order or ticket. To others it does not exist.
		{"GET", "/orders/" + order.ID, nil, [7]int{401, 200, 404, 403, 403, 403, 403}},
		{"GET", "/tickets/" + tickets[0].ID, nil, [7]int{401, 200, 404, 403, 403, 403, 403}},
		// Only the event's own organizer reaches its management pages.
		{"GET", ev, nil, [7]int{401, 403, 403, 200, 404, 403, 403}},
		{"PATCH", ev, eventBody(50, 10000), [7]int{401, 403, 403, 200, 404, 403, 403}},
		{"GET", ev + "/stats", nil, [7]int{401, 403, 403, 200, 404, 403, 403}},
		{"GET", ev + "/tickets", nil, [7]int{401, 403, 403, 200, 404, 403, 403}},
		{"GET", ev + "/staff", nil, [7]int{401, 403, 403, 200, 404, 403, 403}},
		{"PUT", ev + "/staff", map[string]any{"user_ids": []string{assigned.ID}}, [7]int{401, 403, 403, 200, 404, 403, 403}},
		{"PATCH", "/organizer/staff/" + assigned.ID, map[string]any{"name": "Renamed"}, [7]int{401, 403, 403, 200, 404, 403, 403}},
		{"POST", "/organizer/events", eventBody(5, 0), [7]int{401, 403, 403, 201, 201, 403, 403}},
		// The door is for the organizer and the staff assigned to this event.
		{"GET", "/checkin/events/" + event + "/summary", nil, [7]int{401, 403, 403, 200, 403, 200, 403}},
		{"GET", "/checkin/events/" + event + "/recent", nil, [7]int{401, 403, 403, 200, 403, 200, 403}},
		{"POST", "/checkin", map[string]any{"event_id": event, "ticket_number": "x"}, [7]int{401, 403, 403, 200, 403, 200, 403}},
	}
	for _, row := range rows {
		for i, w := range who {
			got := call(row.method, row.path, w.Token, row.body)
			require.Equal(t, row.want[i], got.Status, "%s %s as %s: %s", row.method, row.path, w.name, got.Body)
		}
	}

	// Actions that change state are tried only by people who must be refused.
	refused := []struct {
		method, path string
		by           account
		body         any
		want         int
	}{
		{"POST", "/payments/simulated/" + pending.ID + "/complete", stranger, map[string]any{"outcome": "success"}, 404},
		{"POST", "/orders/" + pending.ID + "/cancel", stranger, nil, 404},
		{"POST", ev + "/cancel", orgB, nil, 404},
		{"POST", ev + "/publish", orgB, nil, 404},
		{"DELETE", ev, orgB, nil, 404},
		{"POST", ev + "/cancel", assigned, nil, 403},
		{"POST", "/orders", orgA, map[string]any{"event_id": event, "quantity": 1}, 403},
	}
	for _, r := range refused {
		got := call(r.method, r.path, r.by.Token, r.body)
		require.Equal(t, r.want, got.Status, "%s %s: %s", r.method, r.path, got.Body)
	}
	call("GET", "/orders/"+pending.ID, owner.Token, nil).data(t, &pending)
	require.Equal(t, "pending", pending.Status)
}

func TestSalesList_ShowsOnlyOwnEvents(t *testing.T) {
	t.Parallel()
	orgA, orgB, buyer := newUser(t, user.RoleOrganizer), newUser(t, user.RoleOrganizer), newUser(t, user.RoleAttendee)
	event := newEvent(t, orgA, 5, 10000)
	buy(t, buyer, event, 1)
	for org, want := range map[account]int{orgA: 1, orgB: 0} {
		for _, path := range []string{"/organizer/orders", "/organizer/orders?event_id=" + event} {
			var items []any
			call("GET", path, org.Token, nil).data(t, &items)
			require.Len(t, items, want, path)
		}
	}
}

func TestOrganizerCannotAssignSomeoneElsesStaff(t *testing.T) {
	t.Parallel()
	orgA, orgB := newUser(t, user.RoleOrganizer), newUser(t, user.RoleOrganizer)
	foreign, attendee := newUser(t, user.RoleStaff, orgB.ID), newUser(t, user.RoleAttendee)
	event := newEvent(t, orgA, 5, 0)
	for _, u := range []account{foreign, attendee, orgA} {
		r := call("PUT", "/organizer/events/"+event+"/staff", orgA.Token, map[string]any{"user_ids": []string{u.ID}})
		require.Equal(t, 404, r.Status, string(r.Body))
	}
}

func TestDraftsArePrivate(t *testing.T) {
	t.Parallel()
	org := newUser(t, user.RoleOrganizer)
	draft, live := newDraft(t, org, 5, 0), newEvent(t, org, 5, 0)
	require.Equal(t, 404, call("GET", "/events/"+draft, "", nil).Status)
	require.Equal(t, 200, call("GET", "/events/"+live, "", nil).Status)
	list := call("GET", "/events?page_size=100", "", nil)
	require.NotContains(t, string(list.Body), draft)
	require.NotContains(t, string(list.Body), "sold_count")
	require.Equal(t, 404, placeOrder(newUser(t, user.RoleAttendee), draft, 1).Status)
}

func TestDeactivatedStaffStopAtOnce(t *testing.T) {
	t.Parallel()
	org := newUser(t, user.RoleOrganizer)
	staff := newUser(t, user.RoleStaff, org.ID)
	require.Equal(t, 200, call("GET", "/staff/events", staff.Token, nil).Status)
	require.Equal(t, 200, call("PATCH", "/organizer/staff/"+staff.ID, org.Token, map[string]any{"is_active": false}).Status)
	require.Equal(t, 401, call("GET", "/staff/events", staff.Token, nil).Status)
	require.Equal(t, 401, login(staff.Email, password).Code)
}

// ---- Sessions ----

func login(email, pass string) *httptest.ResponseRecorder {
	return post("/api/v1/auth/login", `{"email":"`+email+`","password":"`+pass+`"}`, nil)
}

func post(path, body string, cookie *http.Cookie) *httptest.ResponseRecorder {
	req := httptest.NewRequest("POST", path, strings.NewReader(body))
	if cookie != nil {
		req.AddCookie(cookie)
	}
	w := httptest.NewRecorder()
	app.Handler.ServeHTTP(w, req)
	return w
}

func TestRegister_CannotChooseStaffRole(t *testing.T) {
	t.Parallel()
	body := map[string]any{"name": "Eve", "email": "eve@ticker.test", "password": password, "role": "staff"}
	require.Equal(t, 422, call("POST", "/auth/register", "", body).Status)
	body["role"] = "attendee"
	require.Equal(t, 201, call("POST", "/auth/register", "", body).Status)
	body["email"] = "EVE@ticker.test"
	require.Equal(t, 422, call("POST", "/auth/register", "", body).Status, "emails are compared without case")
}

func TestRefreshToken_RotatesAndDetectsReuse(t *testing.T) {
	t.Parallel()
	u := newUser(t, user.RoleAttendee)
	require.Equal(t, 401, login(u.Email, "wrong-password").Code)
	w := login(u.Email, password)
	require.Equal(t, 200, w.Code)
	first := w.Result().Cookies()[0]
	require.True(t, first.HttpOnly)

	w = post("/api/v1/auth/refresh", "", first)
	require.Equal(t, 200, w.Code)
	second := w.Result().Cookies()[0]
	require.NotEqual(t, first.Value, second.Value)
	require.Equal(t, 200, post("/api/v1/auth/refresh", "", first).Code, "two tabs may refresh at once")

	// Long after the rotation, the old token can only come from a thief: end every session.
	_, err := pool.Exec(context.Background(), `UPDATE refresh_tokens SET revoked_at = now() - interval '1 hour' WHERE user_id = $1 AND revoked_at IS NOT NULL`, u.ID)
	require.NoError(t, err)
	require.Equal(t, 401, post("/api/v1/auth/refresh", "", first).Code)
	require.Equal(t, 401, post("/api/v1/auth/refresh", "", second).Code)
}

func TestLogout_EndsSession(t *testing.T) {
	t.Parallel()
	u := newUser(t, user.RoleAttendee)
	c := login(u.Email, password).Result().Cookies()[0]
	require.Equal(t, 204, post("/api/v1/auth/logout", "", c).Code)
	require.Equal(t, 401, post("/api/v1/auth/refresh", "", c).Code)
}
