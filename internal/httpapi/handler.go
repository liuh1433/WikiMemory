package httpapi

import (
	"encoding/json"
	"net/http"
)

// NewHandler returns the HTTP router for the WikiMemory API.
//
// M0 deliberately starts with a single liveness endpoint. Upload, ingestion,
// and query routes will be added as their storage and job pieces come online.
func NewHandler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", healthz)
	return mux
}

func healthz(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]string{
		"status": "ok",
	})
}
