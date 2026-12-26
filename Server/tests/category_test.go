package tests

import (
	"testing"

	"github.com/google/uuid"
	"github.com/stretchr/testify/require"

	"ticker/internal/user"
)

type categoryView struct {
	ID, Name, Icon string
	Mine           bool
	EventCount     int `json:"event_count"`
}

func newCategory(t *testing.T, org account) categoryView {
	t.Helper()
	var c categoryView
	call("POST", "/organizer/categories", org.Token, map[string]any{"name": "Cat " + uuid.NewString()[:8], "icon": "music"}).data(t, &c)
	return c
}

func find(items []categoryView, id string) *categoryView {
	for i := range items {
		if items[i].ID == id {
			return &items[i]
		}
	}
	return nil
}

// Everyone can use a category; only its creator can change it.
func TestCategories_OnlyTheCreatorCanChangeThem(t *testing.T) {
	t.Parallel()
	org, other := newUser(t, user.RoleOrganizer), newUser(t, user.RoleOrganizer)
	c := newCategory(t, org)
	require.True(t, c.Mine)
	path := "/organizer/categories/" + c.ID
	renamed := map[string]any{"name": c.Name + " new", "icon": "trophy"}

	for _, who := range []account{{}, newUser(t, user.RoleAttendee), newUser(t, user.RoleStaff, org.ID), other} {
		want := 403
		if who.Token == "" {
			want = 401
		}
		require.Equal(t, want, call("PATCH", path, who.Token, renamed).Status)
		require.Equal(t, want, call("DELETE", path, who.Token, nil).Status)
	}
	var list []categoryView
	call("GET", "/organizer/categories", other.Token, nil).data(t, &list)
	require.False(t, find(list, c.ID).Mine)
	for _, item := range list {
		if item.Name == "Music" { // built in
			require.Equal(t, 403, call("DELETE", "/organizer/categories/"+item.ID, org.Token, nil).Status)
		}
	}

	call("PATCH", path, org.Token, renamed).data(t, &c)
	require.Equal(t, "trophy", c.Icon)
	require.Equal(t, 422, call("POST", "/organizer/categories", other.Token, map[string]any{"name": " MUSIC ", "icon": "music"}).Status)
	require.Equal(t, 422, call("POST", "/organizer/categories", other.Token, map[string]any{"name": "   ", "icon": "music"}).Status)
	require.Equal(t, 422, call("POST", "/organizer/categories", other.Token, map[string]any{"name": "Fine", "icon": "<svg>"}).Status)
	require.Equal(t, 204, call("DELETE", path, org.Token, nil).Status)
	require.Equal(t, 404, call("DELETE", path, org.Token, nil).Status)
}

func TestCategories_GroupEventsInTheCatalogue(t *testing.T) {
	t.Parallel()
	org, other := newUser(t, user.RoleOrganizer), newUser(t, user.RoleOrganizer)
	c := newCategory(t, org)
	var public []categoryView
	call("GET", "/categories", "", nil).data(t, &public)
	require.Nil(t, find(public, c.ID), "nothing is on sale in it yet")

	event := newEvent(t, other, 5, 0)
	newEvent(t, other, 5, 0) // without a category
	body := eventBody(5, 0)
	body["category_id"] = uuid.NewString()
	require.Equal(t, 422, call("PATCH", "/organizer/events/"+event, other.Token, body).Status)
	body["category_id"] = c.ID
	require.Equal(t, 200, call("PATCH", "/organizer/events/"+event, other.Token, body).Status)

	call("GET", "/categories", "", nil).data(t, &public)
	require.Equal(t, 1, find(public, c.ID).EventCount)
	var events []struct {
		ID           string
		CategoryName string `json:"category_name"`
	}
	call("GET", "/events?category="+c.ID, "", nil).data(t, &events)
	require.Len(t, events, 1)
	require.Equal(t, event, events[0].ID)
	require.Equal(t, c.Name, events[0].CategoryName)
	call("GET", "/organizer/events?category="+c.ID, other.Token, nil).data(t, &events)
	require.Len(t, events, 1)
	require.Equal(t, 400, call("GET", "/events?category=x", "", nil).Status)

	// The holder's tickets carry the category too.
	buyer := newUser(t, user.RoleAttendee)
	require.Equal(t, 201, placeOrder(buyer, event, 1).Status)
	var tickets []struct {
		CategoryID   string `json:"category_id"`
		CategoryName string `json:"category_name"`
	}
	call("GET", "/tickets", buyer.Token, nil).data(t, &tickets)
	require.Len(t, tickets, 1)
	require.Equal(t, c.ID, tickets[0].CategoryID)
	require.Equal(t, c.Name, tickets[0].CategoryName)

	require.Equal(t, "CATEGORY_IN_USE", call("DELETE", "/organizer/categories/"+c.ID, org.Token, nil).code())
	delete(body, "category_id")
	require.Equal(t, 200, call("PATCH", "/organizer/events/"+event, other.Token, body).Status)
	require.Equal(t, 204, call("DELETE", "/organizer/categories/"+c.ID, org.Token, nil).Status)
}
