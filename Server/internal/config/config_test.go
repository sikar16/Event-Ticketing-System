package config

import (
	"testing"

	"github.com/stretchr/testify/require"
)

func TestTestPhonesAreNeverShownOnALiveGateway(t *testing.T) {
	const sandbox, live = "https://paybridge.sandbox.afropays.co", "https://paybridge.afropays.co"
	for _, tc := range []struct {
		env, provider, url, mode string
		show                     bool
	}{
		{"development", ProviderSimulated, sandbox, "simulated", true},
		{"production", ProviderSimulated, sandbox, "simulated", true},
		{"development", ProviderAfropay, sandbox, "sandbox", true},
		{"production", ProviderAfropay, sandbox, "sandbox", false},
		{"development", ProviderAfropay, live, "live", false},
	} {
		c := Config{Env: tc.env, PaymentProvider: tc.provider, AfropayBaseURL: tc.url}
		require.Equal(t, tc.mode, c.PaymentMode(), tc)
		require.Equal(t, tc.show, c.ShowTestPhones(), tc)
	}
}
