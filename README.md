# WikiMemory

A local-first knowledge compiler: **Raw → Claim/Evidence → Wiki Page**.

The project ingests documents, extracts traceable claims, maintains a compiled Markdown wiki, and answers questions with citations to source evidence.

## Status

M0: project bootstrap plus a local frontend prototype. The Go API currently exposes only `GET /healthz`. Database jobs, ingestion, and wiki compilation are next.

## Frontend

The React/Vite frontend lives in [`web/`](web/). It currently uses local sample data. Its liquid-glass shell and controls use [Glisse](https://github.com/0kzh/glisse); details are in [`web/README.md`](web/README.md).

```powershell
cd web
pnpm install
pnpm dev --host 127.0.0.1 --port 5173
```

Open <http://127.0.0.1:5173/> and use the sidebar to move through overview, documents, Wiki, ask, and review. See [`web/README.md`](web/README.md) for routes and mock interactions.

## Requirements

- Go 1.24+ (local toolchain: Go 1.27.5 windows/amd64)
- PostgreSQL 17+ with pgvector (local setup pending)
- `pdftotext` (Poppler) and `pandoc` for document parsing
- Git

## Local services

PostgreSQL 17 with pgvector is provided by Docker Compose. The local image is
pulled through the Daocloud mirror because direct Docker Hub access timed out
on this machine.

```powershell
docker compose up -d db
```

The database is bound to `127.0.0.1:5432` only. Development credentials:

- database: `wikimemory`
- user: `wikimemory`
- password: `wikimemory_dev`

Apply migrations:

```powershell
go install -tags postgres github.com/golang-migrate/migrate/v4/cmd/migrate@latest
migrate -path migrations `
  -database "postgres://wikimemory:wikimemory_dev@127.0.0.1:5432/wikimemory?sslmode=disable" up
```

## Run

```powershell
$env:WIKIMEMORY_HTTP_ADDR = ":8080"
go run ./cmd/api
```

Then:

```powershell
curl.exe http://127.0.0.1:8080/healthz
# {"status":"ok"}
```

Port `8000` is occupied on the current development machine, so the default port is `8080`.

## Checks

```powershell
go test ./...
go vet ./...
```

## Environment

Local environment status and pending setup items are tracked in the project planning documents:

- [MVP 项目规划](../docs/project-plan.md)
- [技术调研与架构设计](../docs/wiki-memory-research-and-design.md)
- [Obsidian Vault 落地设计](../docs/obsidian-vault-design.md)
