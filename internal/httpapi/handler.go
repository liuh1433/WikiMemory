package httpapi

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"net/http"

	"github.com/google/uuid"

	"wikimemory/internal/domain"
	"wikimemory/internal/ingest"
)

const defaultMaxUploadBytes = int64(20 << 20)

// DocumentService 是 HTTP API 使用的用例边界。
type DocumentService interface {
	Upload(ctx context.Context, input ingest.UploadInput) (ingest.UploadResult, error)
	Source(ctx context.Context, id uuid.UUID) (domain.Source, error)
	Job(ctx context.Context, id uuid.UUID) (domain.IngestJob, error)
	ListDocuments(ctx context.Context) ([]domain.SourceSummary, error)
	ListPages(ctx context.Context, sourceID *uuid.UUID) ([]domain.PageSummary, error)
	Page(ctx context.Context, id uuid.UUID) (domain.PageDetail, error)
	Claim(ctx context.Context, id uuid.UUID) (domain.ClaimDetail, error)
}

// Deps 包含 HTTP API 的依赖。
type Deps struct {
	Service        DocumentService
	APIKey         string
	MaxUploadBytes int64
}

type handler struct {
	service        DocumentService
	apiKey         string
	maxUploadBytes int64
}

// NewHandler 返回 WikiMemory API 的 HTTP 路由。
func NewHandler(deps Deps) http.Handler {
	h := &handler{
		service:        deps.Service,
		apiKey:         deps.APIKey,
		maxUploadBytes: deps.MaxUploadBytes,
	}
	if h.maxUploadBytes <= 0 {
		h.maxUploadBytes = defaultMaxUploadBytes
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", healthz)
	mux.Handle("POST /api/v1/documents", h.requireAPIKey(http.HandlerFunc(h.uploadDocument)))
	mux.Handle("GET /api/v1/documents", h.requireAPIKey(http.HandlerFunc(h.listDocuments)))
	mux.Handle("GET /api/v1/documents/{id}", h.requireAPIKey(http.HandlerFunc(h.getDocument)))
	mux.Handle("GET /api/v1/jobs/{id}", h.requireAPIKey(http.HandlerFunc(h.getJob)))
	mux.Handle("GET /api/v1/pages", h.requireAPIKey(http.HandlerFunc(h.listPages)))
	mux.Handle("GET /api/v1/pages/{id}", h.requireAPIKey(http.HandlerFunc(h.getPage)))
	mux.Handle("GET /api/v1/claims/{id}", h.requireAPIKey(http.HandlerFunc(h.getClaim)))
	return mux
}

func healthz(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *handler) requireAPIKey(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if h.apiKey == "" {
			writeError(w, http.StatusServiceUnavailable, "api_key_not_configured", "API Key 未配置")
			return
		}
		provided := r.Header.Get("X-API-Key")
		if subtle.ConstantTimeCompare([]byte(provided), []byte(h.apiKey)) != 1 {
			writeError(w, http.StatusUnauthorized, "unauthorized", "API Key 无效")
			return
		}
		next.ServeHTTP(w, r)
	})
}

type errorEnvelope struct {
	Error errorBody `json:"error"`
}

type errorBody struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, errorEnvelope{Error: errorBody{Code: code, Message: message}})
}
