.PHONY: test vet fmt run-api run-worker build db-up db-down migrate-up migrate-down

DATABASE_URL ?= postgres://wikimemory:wikimemory_dev@127.0.0.1:5432/wikimemory?sslmode=disable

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

db-up:
	docker compose up -d db

db-down:
	docker compose down

migrate-up:
	migrate -path migrations -database "$(DATABASE_URL)" up

migrate-down:
	migrate -path migrations -database "$(DATABASE_URL)" down 1
