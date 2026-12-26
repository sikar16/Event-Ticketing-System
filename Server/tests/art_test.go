package tests

import (
	"testing"

	"github.com/stretchr/testify/require"

	"ticker/internal/user"
)

// The design an organizer picks follows the event to the catalogue, the order and the ticket.
func TestEventArt_IsChosenByTheOrganizerAndShownEverywhere(t *testing.T) {
	t.Parallel()
	org, buyer := newUser(t, user.RoleOrganizer), newUser(t, user.RoleAttendee)
	event := newEvent(t, org, 10, 1000)
	path := "/organizer/events/" + event

	body := eventBody(10, 1000)
	body["art"] = "meskel-wine"
	require.Equal(t, 200, call("PATCH", path, org.Token, body).Status)

	var seen struct {
		Art      string
		EventArt string `json:"event_art"`
	}
	call("GET", "/events/"+event, "", nil).data(t, &seen)
	require.Equal(t, "meskel-wine", seen.Art)
	o := buy(t, buyer, event, 1)
	call("GET", "/orders/"+o.ID, buyer.Token, nil).data(t, &seen)
	require.Equal(t, "meskel-wine", seen.EventArt)
	var tickets []struct {
		EventArt string `json:"event_art"`
	}
	call("GET", "/tickets", buyer.Token, nil).data(t, &tickets)
	require.Equal(t, "meskel-wine", tickets[0].EventArt)

	for _, bad := range []string{"<script>", "meskel", "meskel-wine-x", "MESKEL-WINE"} {
		body["art"] = bad
		require.Equal(t, 422, call("PATCH", path, org.Token, body).Status, bad)
	}
}
