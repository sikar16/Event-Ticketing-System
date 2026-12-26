// Package afropay talks to the AfroPay (PayBridge) gateway. It is a Go port of the
// integration already running in the Debora project; field spellings such as
// "complitedUrl" and "Refrence" are AfroPay's own.
package afropay

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"ticker/internal/payment"
)

const (
	Name                 = "afropay"
	createPath           = "/api/v1/Transaction/CreateTransaction"
	descriptionMaxLength = 50
	requestTimeout       = 15 * time.Second
)

type Provider struct {
	baseURL, apiKey, webURL, apiURL string
	signer                          Signer
	http                            *http.Client
}

func New(baseURL, apiKey, webURL, apiURL string, signer Signer) *Provider {
	return &Provider{baseURL: baseURL, apiKey: apiKey, webURL: webURL, apiURL: apiURL, signer: signer,
		http: &http.Client{Timeout: requestTimeout}}
}

func (*Provider) Name() string { return Name }

func (*Provider) RequiresPhone() bool { return true }

type orderItem struct {
	ItemName string  `json:"itemName"`
	Price    float64 `json:"price"`
	Quantity int     `json:"quantity"`
}

type createRequest struct {
	Description       string  `json:"description"`
	ImageURL          string  `json:"imageUrl"`
	Amount            float64 `json:"amount"`
	Currency          string  `json:"currency"`
	Phone             string  `json:"phone"`
	MerchantOrderID   string  `json:"MerchantOrderId"`
	CallbackURL       string  `json:"callbackUrl"`
	CompletedURL      string  `json:"complitedUrl"`
	CancelRedirectURL string  `json:"cancelRedirectUrl"`
	FailedRedirectURL string  `json:"failedRedirectUrl"`
	Order             struct {
		Items []orderItem `json:"items"`
	} `json:"order"`
}

func (p *Provider) CreateCheckout(ctx context.Context, in payment.CheckoutInput) (payment.CheckoutSession, error) {
	if in.TotalCents <= 0 || in.UnitPriceCents <= 0 {
		return payment.CheckoutSession{}, errors.New("afropay: amount must be positive")
	}
	status := p.webURL + "/orders/" + in.OrderID + "/status"
	body := createRequest{
		Description:       truncate(fmt.Sprintf("%d x %s", in.Quantity, in.EventTitle), descriptionMaxLength),
		ImageURL:          p.webURL + "/logo.png",
		Amount:            birr(in.TotalCents),
		Currency:          in.Currency,
		Phone:             in.Phone,
		MerchantOrderID:   in.MerchantOrderID,
		CallbackURL:       p.callbackURL(in.MerchantOrderID),
		CompletedURL:      status,
		CancelRedirectURL: status + "?cancelled=1",
		FailedRedirectURL: status + "?failed=1",
	}
	for i := range in.Quantity {
		body.Order.Items = append(body.Order.Items, orderItem{
			ItemName: fmt.Sprintf("%s #%d", in.EventTitle, i+1), Price: birr(in.UnitPriceCents), Quantity: 1,
		})
	}
	payload, err := json.Marshal(body)
	if err != nil {
		return payment.CheckoutSession{}, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, p.baseURL+createPath, bytes.NewReader(payload))
	if err != nil {
		return payment.CheckoutSession{}, err
	}
	req.Header.Set("X-Api-Key", p.apiKey)
	req.Header.Set("Content-Type", "application/json")
	res, err := p.http.Do(req)
	if err != nil {
		return payment.CheckoutSession{}, fmt.Errorf("afropay: %w", err)
	}
	defer func() { _ = res.Body.Close() }()
	raw, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		return payment.CheckoutSession{}, fmt.Errorf("afropay: read response: %w", err)
	}
	return parseCreateResponse(res.StatusCode, raw)
}

func parseCreateResponse(status int, raw []byte) (payment.CheckoutSession, error) {
	var root any
	if err := json.Unmarshal(raw, &root); err != nil {
		return payment.CheckoutSession{}, fmt.Errorf("afropay: status %d with a body that is not JSON", status)
	}
	object, _ := root.(map[string]any)
	if ok, isBool := object["isSuccess"].(bool); status >= 300 || (isBool && !ok) {
		return payment.CheckoutSession{}, fmt.Errorf("afropay: rejected with status %d: %s",
			status, truncate(findValue(root, "message", "error", "title"), 200))
	}
	link := findValue(root, "paymentUrl", "checkoutUrl", "redirectUrl", "paymentLink", "cardPaymentUrl")
	if !isHTTP(link) {
		link, _ = object["data"].(string)
	}
	if !isHTTP(link) {
		return payment.CheckoutSession{}, errors.New("afropay: response has no payment url")
	}
	return payment.CheckoutSession{
		PaymentURL: link,
		Reference:  findValue(root, "refrence", "reference", "transactionReference", "paymentReference"),
	}, nil
}

func (p *Provider) callbackURL(merchantOrderID string) string {
	q := url.Values{"order": {merchantOrderID}, "token": {p.signer.Sign(merchantOrderID)}}
	return p.apiURL + "/api/v1/payments/afropay/webhook?" + q.Encode()
}

// findValue searches nested JSON for the first non-empty string or number under one of the
// names, ignoring case. Names are tried in order, so the result does not depend on map order.
func findValue(root any, names ...string) string {
	for _, name := range names {
		if v := findOne(root, name); v != "" {
			return v
		}
	}
	return ""
}

func findOne(node any, name string) string {
	switch n := node.(type) {
	case map[string]any:
		for key, value := range n {
			if strings.EqualFold(key, name) {
				switch v := value.(type) {
				case string:
					if v != "" {
						return v
					}
				case float64:
					return fmt.Sprint(v)
				}
			}
		}
		for _, value := range n {
			if v := findOne(value, name); v != "" {
				return v
			}
		}
	case []any:
		for _, value := range n {
			if v := findOne(value, name); v != "" {
				return v
			}
		}
	}
	return ""
}

func isHTTP(s string) bool {
	return strings.HasPrefix(s, "https://") || strings.HasPrefix(s, "http://")
}

func birr(cents int64) float64 { return float64(cents) / 100 }

func truncate(s string, n int) string {
	r := []rune(strings.TrimSpace(s))
	if len(r) > n {
		r = r[:n]
	}
	return string(r)
}
