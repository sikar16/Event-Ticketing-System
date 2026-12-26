package tests

import (
	"strings"
	"testing"

	"github.com/stretchr/testify/require"

	"ticker/internal/user"
)

// Rule 2: a ticket gets someone in only once.

type verdict struct {
	Valid   bool
	Code    string
	Message string
	Ticket  *struct {
		GuestName string `json:"guest_name"`
	}
}

func scan(t *testing.T, staff account, event, code string) verdict {
	t.Helper()
	var v verdict
	call("POST", "/checkin", staff.Token, map[string]any{"event_id": event, "ticket_number": code}).data(t, &v)
	return v
}

func assign(t *testing.T, org account, event string, staff ...account) {
	t.Helper()
	ids := []string{}
	for _, s := range staff {
		ids = append(ids, s.ID)
	}
	require.Equal(t, 200, call("PUT", "/organizer/events/"+event+"/staff", org.Token, map[string]any{"user_ids": ids}).Status)
}

func TestConcurrentCheckin_AdmitsOnce(t *testing.T) {
	t.Parallel()
	org, buyer := newUser(t, user.RoleOrganizer), newUser(t, user.RoleAttendee)
	gates := []account{newUser(t, user.RoleStaff, org.ID), newUser(t, user.RoleStaff, org.ID)}
	event := newEvent(t, org, 5, 10000)
	assign(t, org, event, gates...)
	buy(t, buyer, event, 1)
	code := ticketCodes(t, buyer)[0]

	counts := map[string]int{}
	for _, v := range together(50, func(i int) verdict { return scan(t, gates[i%2], event, code) }) {
		counts[v.Code]++
		require.Equal(t, v.Code == "VALID", v.Valid)
	}
	require.Equal(t, map[string]int{"VALID": 1, "ALREADY_VERIFIED": 49}, counts)

	var sum struct {
		Sold      int
		CheckedIn int `json:"checked_in"`
	}
	call("GET", "/checkin/events/"+event+"/summary", gates[0].Token, nil).data(t, &sum)
	require.Equal(t, 1, sum.CheckedIn)
}

func TestCheckin_Reasons(t *testing.T) {
	t.Parallel()
	org, buyer := newUser(t, user.RoleOrganizer), newUser(t, user.RoleAttendee)
	event, other := newEvent(t, org, 5, 10000), newEvent(t, org, 5, 10000)
	buy(t, buyer, event, 2)
	codes := ticketCodes(t, buyer)

	require.Equal(t, "INVALID_INPUT", scan(t, org, event, "  ").Code)
	require.Equal(t, "NOT_FOUND", scan(t, org, event, "TK-0000-0000-0000-0000").Code)
	require.Equal(t, "NOT_FOUND", scan(t, org, event, "hello").Code)

	wrong := scan(t, org, other, codes[0])
	require.Equal(t, "WRONG_EVENT", wrong.Code)
	require.Nil(t, wrong.Ticket)

	first := scan(t, org, event, codes[0])
	require.Equal(t, "VALID", first.Code, "a wrong-event scan must not use the ticket up")
	require.Equal(t, "Test attendee", first.Ticket.GuestName)
	again := scan(t, org, event, codes[0])
	require.Equal(t, "ALREADY_VERIFIED", again.Code)
	require.Contains(t, again.Message, "by Test organizer at")

	require.Equal(t, 200, call("POST", "/organizer/events/"+event+"/cancel", org.Token, nil).Status)
	require.Equal(t, "VOID", scan(t, org, event, codes[1]).Code)
	require.Equal(t, "ALREADY_VERIFIED", scan(t, org, event, codes[0]).Code)
}

func TestCheckin_AcceptsTypedAndPastedCodes(t *testing.T) {
	t.Parallel()
	org, buyer := newUser(t, user.RoleOrganizer), newUser(t, user.RoleAttendee)
	event := newEvent(t, org, 5, 10000)
	buy(t, buyer, event, 1)
	code := ticketCodes(t, buyer)[0]
	require.Equal(t, "VALID", scan(t, org, event, " "+strings.ToLower(strings.ReplaceAll(code, "-", ""))+" ").Code)
	require.Equal(t, "ALREADY_VERIFIED", scan(t, org, event, "https://ticker.test/t/"+code+"?x=1").Code)
}
