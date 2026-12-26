package afropay

import (
	"io"
	"log/slog"

	"github.com/gin-gonic/gin"

	"ticker/internal/payment"
	"ticker/internal/platform/httpx"
)

type Handler struct {
	signer  Signer
	settler payment.Settler
}

func NewHandler(signer Signer, settler payment.Settler) *Handler {
	return &Handler{signer: signer, settler: settler}
}

func (h *Handler) Routes(api *gin.RouterGroup) {
	api.GET("/payments/afropay/webhook", func(c *gin.Context) { httpx.OK(c, gin.H{"status": "active"}) })
	api.POST("/payments/afropay/webhook", h.webhook)
}

func (h *Handler) webhook(c *gin.Context) {
	order := c.Query("order")
	if !h.signer.Valid(order, c.Query("token")) {
		httpx.Fail(c, httpx.Unauthorized("INVALID_TOKEN", "The callback token is not valid."))
		return
	}
	raw, err := io.ReadAll(c.Request.Body)
	if err != nil {
		httpx.Fail(c, httpx.BadRequest("BAD_REQUEST", "The body could not be read."))
		return
	}
	cb, err := parseCallback(raw)
	if err != nil {
		httpx.Fail(c, httpx.BadRequest("BAD_REQUEST", err.Error()))
		return
	}
	if cb.MerchantOrderID != "" && cb.MerchantOrderID != order {
		httpx.Fail(c, httpx.BadRequest("ORDER_MISMATCH", "The body is about a different order."))
		return
	}
	outcome := mapStatus(cb.Status)
	if outcome == payment.Success && cb.AmountCents == nil {
		httpx.Fail(c, httpx.BadRequest("BAD_REQUEST", "amount is required for a successful payment"))
		return
	}
	slog.InfoContext(c, "afropay callback", "order", order, "status", cb.Status, "reference", cb.Reference)
	if err := h.settler.ApplyPaymentResult(c, order, payment.Result{
		Provider: Name, Outcome: outcome, RawStatus: cb.Status, Reference: cb.Reference,
		AmountCents: cb.AmountCents, Currency: cb.Currency, Payload: raw,
	}); err != nil {
		httpx.Fail(c, err)
		return
	}
	httpx.OK(c, gin.H{"received": true})
}
