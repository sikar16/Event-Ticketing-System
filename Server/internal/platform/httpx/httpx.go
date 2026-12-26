// Package httpx holds the response envelope, typed errors, binding and pagination.
package httpx

import (
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"reflect"
	"strconv"
	"strings"
	"sync"

	"github.com/gin-gonic/gin"
	"github.com/gin-gonic/gin/binding"
	"github.com/go-playground/validator/v10"
	"github.com/google/uuid"
)

// AppError is an error that is safe to show to the caller.
type AppError struct {
	Status  int               `json:"-"`
	Code    string            `json:"code"`
	Message string            `json:"message"`
	Fields  map[string]string `json:"fields,omitempty"`
}

func (e *AppError) Error() string { return e.Code + ": " + e.Message }

func NewError(status int, code, message string) *AppError {
	return &AppError{Status: status, Code: code, Message: message}
}
func BadRequest(code, msg string) *AppError   { return NewError(http.StatusBadRequest, code, msg) }
func Unauthorized(code, msg string) *AppError { return NewError(http.StatusUnauthorized, code, msg) }
func Forbidden(msg string) *AppError          { return NewError(http.StatusForbidden, "FORBIDDEN", msg) }
func Conflict(code, msg string) *AppError     { return NewError(http.StatusConflict, code, msg) }
func NotFound(what string) *AppError {
	return NewError(http.StatusNotFound, "NOT_FOUND", what+" was not found.")
}
func Invalid(fields map[string]string) *AppError {
	return &AppError{
		Status: http.StatusUnprocessableEntity, Code: "VALIDATION_FAILED",
		Message: "Please check the highlighted fields.", Fields: fields,
	}
}

type Meta struct {
	Page     int `json:"page"`
	PageSize int `json:"page_size"`
	Total    int `json:"total"`
}

func OK(c *gin.Context, data any)      { c.JSON(http.StatusOK, gin.H{"data": data}) }
func Created(c *gin.Context, data any) { c.JSON(http.StatusCreated, gin.H{"data": data}) }
func NoContent(c *gin.Context)         { c.Status(http.StatusNoContent) }
func Paginated(c *gin.Context, data any, p Page, total int) {
	c.JSON(http.StatusOK, gin.H{"data": data, "meta": Meta{Page: p.Number, PageSize: p.Size, Total: total}})
}

// Fail writes an AppError as is. Anything else is logged and hidden behind a 500.
func Fail(c *gin.Context, err error) {
	var app *AppError
	if !errors.As(err, &app) {
		slog.ErrorContext(c, "request failed",
			"error", err, "path", c.FullPath(), "request_id", c.GetString("request_id"))
		app = NewError(http.StatusInternalServerError, "INTERNAL", "Something went wrong. Please try again.")
	}
	c.AbortWithStatusJSON(app.Status, gin.H{"error": app})
}

// Bind decodes and validates a JSON body. It writes the error response itself and reports success.
func Bind(c *gin.Context, dst any) bool {
	err := c.ShouldBindJSON(dst)
	if err == nil {
		return true
	}
	var invalid validator.ValidationErrors
	if errors.As(err, &invalid) {
		fields := make(map[string]string, len(invalid))
		for _, f := range invalid {
			fields[f.Field()] = message(f)
		}
		Fail(c, Invalid(fields))
		return false
	}
	msg := "The request body is not valid JSON."
	if errors.Is(err, io.EOF) {
		msg = "The request body is empty."
	}
	Fail(c, BadRequest("BAD_REQUEST", msg))
	return false
}

func message(f validator.FieldError) string {
	text := f.Kind() == reflect.String
	switch f.Tag() {
	case "required":
		return "This field is required."
	case "email":
		return "Enter a valid email address."
	case "oneof":
		return "Choose one of: " + strings.ReplaceAll(f.Param(), " ", ", ") + "."
	case "min", "gte":
		if text {
			return fmt.Sprintf("Use at least %s characters.", f.Param())
		}
		return fmt.Sprintf("Must be at least %s.", f.Param())
	case "max", "lte":
		if text {
			return fmt.Sprintf("Use at most %s characters.", f.Param())
		}
		return fmt.Sprintf("Must be at most %s.", f.Param())
	default:
		return "This value is not valid."
	}
}

// UseJSONFieldNames makes validation errors use JSON names instead of Go field names.
// The validator is global, so it is configured once.
var UseJSONFieldNames = sync.OnceFunc(func() {
	if v, ok := binding.Validator.Engine().(*validator.Validate); ok {
		v.RegisterTagNameFunc(func(f reflect.StructField) string {
			name, _, _ := strings.Cut(f.Tag.Get("json"), ",")
			return name
		})
	}
})

// ID reads a UUID path parameter. A malformed id cannot exist, so it is a 404.
func ID(c *gin.Context, name, what string) (string, bool) {
	id, err := uuid.Parse(c.Param(name))
	if err != nil {
		Fail(c, NotFound(what))
		return "", false
	}
	return id.String(), true
}

type Page struct{ Number, Size int }

func (p Page) Offset() int { return (p.Number - 1) * p.Size }

func ParsePage(c *gin.Context) Page {
	number, _ := strconv.Atoi(c.Query("page"))
	size, _ := strconv.Atoi(c.Query("page_size"))
	if size < 1 {
		size = 20
	}
	return Page{Number: min(max(number, 1), 100_000), Size: min(size, 100)}
}
