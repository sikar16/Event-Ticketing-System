package afropay

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"math"
	"strconv"
	"strings"

	"ticker/internal/payment"
)

// Signer makes the per-order token in the callback URL. AfroPay does not sign its callbacks,
// so without this anyone who knows an order id could mark it as paid.
type Signer struct{ key []byte }

func NewSigner(secret string) Signer {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte("afropay-callback"))
	return Signer{key: mac.Sum(nil)}
}

func (s Signer) Sign(merchantOrderID string) string {
	mac := hmac.New(sha256.New, s.key)
	mac.Write([]byte(merchantOrderID))
	return hex.EncodeToString(mac.Sum(nil))
}

func (s Signer) Valid(merchantOrderID, token string) bool {
	return hmac.Equal([]byte(s.Sign(merchantOrderID)), []byte(token))
}

type callback struct {
	MerchantOrderID string
	Status          string
	Reference       string
	AmountCents     *int64
	Currency        string
}

// parseCallback accepts every field spelling Debora has seen from AfroPay.
func parseCallback(raw []byte) (callback, error) {
	var body map[string]any
	if err := json.Unmarshal(raw, &body); err != nil {
		return callback{}, errors.New("callback is not a JSON object")
	}
	text := func(names ...string) string {
		for _, name := range names {
			for key, value := range body {
				if !strings.EqualFold(key, name) {
					continue
				}
				switch v := value.(type) {
				case string:
					if s := strings.TrimSpace(v); s != "" {
						return s
					}
				case float64:
					return strconv.FormatFloat(v, 'f', -1, 64)
				}
			}
		}
		return ""
	}
	cb := callback{
		MerchantOrderID: text("MerchantOrderId", "merchant_order_id"),
		Status:          text("Status", "payment_status"),
		Reference:       text("Refrence", "Reference", "ProviderReference", "provider_reference"),
		Currency:        strings.ToUpper(text("Currency")),
	}
	if cb.Status == "" {
		return callback{}, errors.New("status is required")
	}
	if raw := text("Amount"); raw != "" {
		amount, err := strconv.ParseFloat(raw, 64)
		if err != nil || math.IsNaN(amount) || amount < 0 || amount > 1e12 {
			return callback{}, errors.New("amount is not a number")
		}
		cents := int64(math.Round(amount * 100))
		cb.AmountCents = &cents
	}
	return cb, nil
}

func mapStatus(status string) payment.Outcome {
	switch strings.ToUpper(strings.TrimSpace(status)) {
	case "SUCCESS":
		return payment.Success
	case "FAILED":
		return payment.Failed
	case "CANCELED", "CANCELLED", "EXPIRED", "UNAUTHORIZED":
		return payment.Cancelled
	default: // PENDING, PROCESSING, or a status we do not know: record it, change nothing
		return payment.Pending
	}
}
