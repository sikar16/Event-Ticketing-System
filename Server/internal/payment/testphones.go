package payment

// TestPhone is a number that always leads to the same result. No money moves.
type TestPhone struct {
	Phone   string  `json:"phone"`
	Label   string  `json:"label"`
	Outcome Outcome `json:"outcome"`
}

// TestPhones are the numbers AfroPay prepares for its sandbox checkout
// (https://api-doc.dev.afropays.co/sandbox-env). The simulated provider follows them too.
var TestPhones = []TestPhone{
	{Phone: "251999999999", Label: "SuccessPhone", Outcome: Success},
	{Phone: "251911111111", Label: "FailedPhone", Outcome: Failed},
	{Phone: "251922222222", Label: "CancelPhone", Outcome: Cancelled},
}

// TestOutcome is the result a phone leads to in the simulator; ordinary numbers succeed.
func TestOutcome(phone string) Outcome {
	for _, t := range TestPhones {
		if t.Phone == phone {
			return t.Outcome
		}
	}
	return Success
}
