FROM golang:1.27.5-alpine AS build

WORKDIR /src

COPY go.mod ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build \
    -buildvcs=false \
    -trimpath \
    -ldflags="-s -w" \
    -o /out/wikimemory-api \
    ./cmd/api

FROM alpine:3.22

RUN apk add --no-cache ca-certificates \
    && addgroup -S app \
    && adduser -S -G app app

COPY --from=build /out/wikimemory-api /usr/local/bin/wikimemory-api

USER app
EXPOSE 8080

ENTRYPOINT ["/usr/local/bin/wikimemory-api"]
