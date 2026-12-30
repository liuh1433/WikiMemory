FROM golang:1.27.5-alpine AS build

WORKDIR /src

ENV GOPROXY=https://goproxy.cn,direct

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build \
    -buildvcs=false \
    -trimpath \
    -ldflags="-s -w" \
    -o /out/wikimemory-api \
    ./cmd/api \
    && CGO_ENABLED=0 GOOS=linux go build \
    -buildvcs=false \
    -trimpath \
    -ldflags="-s -w" \
    -o /out/wikimemory-worker \
    ./cmd/worker

FROM alpine:3.22

RUN apk add --no-cache ca-certificates \
    && addgroup -S app \
    && adduser -S -G app app \
    && mkdir -p /data \
    && chown -R app:app /data

COPY --from=build /out/wikimemory-api /usr/local/bin/wikimemory-api
COPY --from=build /out/wikimemory-worker /usr/local/bin/wikimemory-worker

USER app
EXPOSE 8080

ENTRYPOINT ["/usr/local/bin/wikimemory-api"]
