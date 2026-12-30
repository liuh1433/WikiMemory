.PHONY: test vet fmt run-api run-worker build db-up db-down migrate-up migrate-down up down logs web-dev web-build web-lint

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

up:
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f

migrate-up:
	migrate -path migrations -database "$(DATABASE_URL)" up

migrate-down:
	migrate -path migrations -database "$(DATABASE_URL)" down 1

web-dev:
	pnpm --dir web dev --host 127.0.0.1 --port 5173

web-build:
	pnpm --dir web build

web-lint:
	pnpm --dir web lint
