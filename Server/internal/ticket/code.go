package ticket

import (
	"crypto/rand"
	"encoding/base32"
	"regexp"
	"strings"
)

// Crockford base32 has no I, L, O or U, so a code read aloud or typed is hard to get wrong.
var encoding = base32.NewEncoding("0123456789ABCDEFGHJKMNPQRSTVWXYZ").WithPadding(base32.NoPadding)

const prefix = "TK"

// NewCode returns 80 random bits as TK-XXXX-XXXX-XXXX-XXXX.
func NewCode() string {
	b := make([]byte, 10)
	_, _ = rand.Read(b)
	return format(encoding.EncodeToString(b))
}

func format(body string) string {
	return strings.Join([]string{prefix, body[0:4], body[4:8], body[8:12], body[12:16]}, "-")
}

var (
	inText   = regexp.MustCompile(`TK(?:-[0-9A-Z]{4}){4}`)
	notAlnum = regexp.MustCompile(`[^0-9A-Z]`)
	lookLike = strings.NewReplacer("O", "0", "I", "1", "L", "1")
)

// NormalizeCode turns scanned or typed input into the stored form. Input that cannot be a
// code comes back cleaned up, so the caller can answer "not found" and still show it.
func NormalizeCode(raw string) string {
	text := strings.ToUpper(strings.TrimSpace(raw))
	if m := inText.FindString(text); m != "" { // also finds a code inside a pasted link
		text = m
	}
	body := notAlnum.ReplaceAllString(text, "")
	if len(body) == 18 {
		body = strings.TrimPrefix(body, prefix)
	}
	if len(body) != 16 {
		return text
	}
	return format(lookLike.Replace(body))
}
