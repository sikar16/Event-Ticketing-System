package ticket

import (
	"testing"

	"github.com/stretchr/testify/require"
)

func TestNewCode(t *testing.T) {
	seen := map[string]bool{}
	for range 1000 {
		c := NewCode()
		require.Regexp(t, `^TK(-[0-9A-HJKMNP-TV-Z]{4}){4}$`, c)
		require.Equal(t, c, NormalizeCode(c))
		seen[c] = true
	}
	require.Len(t, seen, 1000)
}

func TestNormalizeCode(t *testing.T) {
	const want = "TK-7F3K-9Q01-2MZX-A8B1"
	for _, in := range []string{
		want, "  tk-7f3k-9q01-2mzx-a8b1 ", "TK7F3K9Q012MZXA8B1", "7F3K9Q012MZXA8B1", "7F3K 9QOI 2MZX A8BL",
		"https://ticker.test/t/" + want + "?from=mail",
	} {
		require.Equal(t, want, NormalizeCode(in), in)
	}
	// A code whose random part itself starts with TK keeps it.
	require.Equal(t, "TK-TK00-0000-0000-0000", NormalizeCode("TK00000000000000"))
	require.Equal(t, "", NormalizeCode("   "))
	require.Equal(t, "HELLO", NormalizeCode("hello"))
}
