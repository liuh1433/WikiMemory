# WikiMemory

A local-first knowledge compiler: **Raw → Claim/Evidence → Wiki Page**.

The project ingests documents, extracts traceable claims, maintains a compiled Markdown wiki, and answers questions with citations to source evidence.

## Status

M0: project bootstrap. The Go API currently exposes only `GET /healthz`. Database jobs, ingestion, and wiki compilation are next.

## Requirements

- Go 1.24+ (local toolchain: Go 1.27.5 windows/amd64)
- PostgreSQL 17+ with pgvector (local setup pending)
- `pdftotext` (Poppler) and `pandoc` for document parsing
- Git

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
