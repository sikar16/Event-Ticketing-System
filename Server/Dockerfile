# syntax=docker/dockerfile:1
ARG GO_IMAGE=golang:1.27-alpine
ARG RUNTIME_IMAGE=alpine:latest

FROM ${GO_IMAGE} AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod go mod download
COPY . .
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/ ./cmd/...

FROM ${RUNTIME_IMAGE}
# CA certificates come from the build image, so no package install is needed here.
COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=build /out/ /usr/local/bin/
USER 65534:65534
EXPOSE 8080
CMD ["api"]
