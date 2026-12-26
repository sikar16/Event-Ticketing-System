package order

import (
	"testing"

	"github.com/stretchr/testify/require"
)

func TestMerchantOrderID_FitsAfropayLimit(t *testing.T) {
	a, b := newMerchantOrderID(), newMerchantOrderID()
	require.NotEqual(t, a, b)
	require.Regexp(t, `^TK[0-9a-f]{32}$`, a)
	require.LessOrEqual(t, len(a), merchantOrderIDMaxSize)
}
