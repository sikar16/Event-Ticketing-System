// Package simulated is the default gateway: a page in our own client that lets the buyer
// choose the result. AfroPay's prepared test phones preselect theirs.
package simulated

import (
	"context"

	"ticker/internal/payment"
)

const Name = "simulated"

type Provider struct{ webURL string }

func New(webURL string) Provider { return Provider{webURL: webURL} }

func (Provider) Name() string { return Name }

func (Provider) RequiresPhone() bool { return false }

func (p Provider) CreateCheckout(_ context.Context, in payment.CheckoutInput) (payment.CheckoutSession, error) {
	return payment.CheckoutSession{
		PaymentURL: p.webURL + "/pay/simulated/" + in.OrderID + "?outcome=" + string(payment.TestOutcome(in.Phone)),
		Reference:  "SIM-" + in.MerchantOrderID,
	}, nil
}
