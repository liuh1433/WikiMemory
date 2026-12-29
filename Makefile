.PHONY: test vet fmt run-api run-worker build

test:
	go test ./...

vet:
	go vet ./...

fmt:
	gofmt -w cmd internal

run-api:
	go run ./cmd/api

run-worker:
	go run ./cmd/worker

build:
	go build ./...
