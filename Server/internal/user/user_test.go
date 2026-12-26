package user

import (
	"testing"

	"github.com/stretchr/testify/require"
)

func TestNormalizePhone(t *testing.T) {
	for _, in := range []string{"0911234567", "911234567", "+251 911 234 567", "251911234567", "0911-234-567"} {
		got, ok := NormalizePhone(in)
		require.True(t, ok, in)
		require.Equal(t, "251911234567", *got)
	}
	got, ok := NormalizePhone(" ")
	require.True(t, ok)
	require.Nil(t, got)
	for _, in := range []string{"123", "0811234567", "09112345678", "abc"} {
		_, ok := NormalizePhone(in)
		require.False(t, ok, in)
	}
}
