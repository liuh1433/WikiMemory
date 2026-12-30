package httpapi

import (
	"net/http"
	"time"

	"github.com/google/uuid"

	"wikimemory/internal/domain"
)

type documentListResponse struct {
	Documents []documentSummaryResponse `json:"documents"`
}

type documentSummaryResponse struct {
	sourceResponse
	SpanCount   int              `json:"span_count"`
	ClaimCount  int              `json:"claim_count"`
	SummaryPage *pageRefResponse `json:"summary_page"`
	LatestJob   *jobRefResponse  `json:"latest_job"`
}

type pageRefResponse struct {
	ID    string `json:"id"`
	Path  string `json:"path"`
	Title string `json:"title"`
}

type jobRefResponse struct {
	ID        string  `json:"id"`
	Status    string  `json:"status"`
	Attempts  int     `json:"attempts"`
	LastError *string `json:"last_error"`
}

type pageListResponse struct {
	Pages []pageSummaryResponse `json:"pages"`
}

type pageSummaryResponse struct {
	ID              string    `json:"id"`
	Path            string    `json:"path"`
	Type            string    `json:"type"`
	Title           string    `json:"title"`
	Status          string    `json:"status"`
	ReviewState     string    `json:"review_state"`
	SourceID        *string   `json:"source_id"`
	CurrentRevision int       `json:"current_revision"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
	ClaimCount      int       `json:"claim_count"`
}

type pageDetailResponse struct {
	ID              string                `json:"id"`
	Path            string                `json:"path"`
	Type            string                `json:"type"`
	Title           string                `json:"title"`
	Content         string                `json:"content"`
	Status          string                `json:"status"`
	ReviewState     string                `json:"review_state"`
	SourceID        *string               `json:"source_id"`
	CurrentRevision int                   `json:"current_revision"`
	CreatedAt       time.Time             `json:"created_at"`
	UpdatedAt       time.Time             `json:"updated_at"`
	ClaimCount      int                   `json:"claim_count"`
	Claims          []claimDetailResponse `json:"claims"`
}

type claimDetailResponse struct {
	ID               string             `json:"id"`
	ContentHash      string             `json:"content_hash"`
	Text             string             `json:"text"`
	Status           string             `json:"status"`
	Confidence       float64            `json:"confidence"`
	ValidFrom        *time.Time         `json:"valid_from"`
	ValidTo          *time.Time         `json:"valid_to"`
	Scope            *string            `json:"scope"`
	ExtractorVersion string             `json:"extractor_version"`
	CreatedAt        time.Time          `json:"created_at"`
	UpdatedAt        time.Time          `json:"updated_at"`
	Evidence         []evidenceResponse `json:"evidence"`
}

type evidenceResponse struct {
	ID               string                  `json:"id"`
	ClaimID          string                  `json:"claim_id"`
	SpanID           string                  `json:"span_id"`
	Quote            string                  `json:"quote"`
	SupportType      string                  `json:"support_type"`
	ExtractorVersion string                  `json:"extractor_version"`
	CreatedAt        time.Time               `json:"created_at"`
	Span             spanReferenceResponse   `json:"span"`
	Source           sourceReferenceResponse `json:"source"`
}

type spanReferenceResponse struct {
	ID          string  `json:"id"`
	SourceID    string  `json:"source_id"`
	Ordinal     int     `json:"ordinal"`
	Page        *int    `json:"page"`
	SectionPath *string `json:"section_path"`
	CharStart   int     `json:"char_start"`
	CharEnd     int     `json:"char_end"`
	Text        string  `json:"text"`
}

type sourceReferenceResponse struct {
	ID       string `json:"id"`
	Filename string `json:"filename"`
}

func (h *handler) listDocuments(w http.ResponseWriter, r *http.Request) {
	if h.service == nil {
		writeError(w, http.StatusInternalServerError, "internal_error", "服务器内部错误")
		return
	}

	documents, err := h.service.ListDocuments(r.Context())
	if err != nil {
		h.writeIngestError(w, err)
		return
	}
	result := make([]documentSummaryResponse, 0, len(documents))
	for _, document := range documents {
		result = append(result, documentSummaryFromDomain(document))
	}
	writeJSON(w, http.StatusOK, documentListResponse{Documents: result})
}

func (h *handler) listPages(w http.ResponseWriter, r *http.Request) {
	if h.service == nil {
		writeError(w, http.StatusInternalServerError, "internal_error", "服务器内部错误")
		return
	}

	var sourceID *uuid.UUID
	if raw := r.URL.Query().Get("source_id"); raw != "" {
		parsed, err := uuid.Parse(raw)
		if err != nil {
			writeError(w, http.StatusBadRequest, "invalid_request", "无效的来源 ID")
			return
		}
		sourceID = &parsed
	}

	pages, err := h.service.ListPages(r.Context(), sourceID)
	if err != nil {
		h.writeIngestError(w, err)
		return
	}
	result := make([]pageSummaryResponse, 0, len(pages))
	for _, page := range pages {
		result = append(result, pageSummaryFromDomain(page))
	}
	writeJSON(w, http.StatusOK, pageListResponse{Pages: result})
}

func (h *handler) getPage(w http.ResponseWriter, r *http.Request) {
	if h.service == nil {
		writeError(w, http.StatusInternalServerError, "internal_error", "服务器内部错误")
		return
	}

	id, err := uuid.Parse(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_request", "无效的页面 ID")
		return
	}
	detail, err := h.service.Page(r.Context(), id)
	if err != nil {
		h.writeIngestError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, pageDetailFromDomain(detail))
}

func (h *handler) getClaim(w http.ResponseWriter, r *http.Request) {
	if h.service == nil {
		writeError(w, http.StatusInternalServerError, "internal_error", "服务器内部错误")
		return
	}

	id, err := uuid.Parse(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_request", "无效的 Claim ID")
		return
	}
	detail, err := h.service.Claim(r.Context(), id)
	if err != nil {
		h.writeIngestError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, claimDetailFromDomain(detail))
}

func documentSummaryFromDomain(summary domain.SourceSummary) documentSummaryResponse {
	response := documentSummaryResponse{
		sourceResponse: sourceResponseFromDomain(summary.Source),
		SpanCount:      summary.SpanCount,
		ClaimCount:     summary.ClaimCount,
	}
	if summary.SummaryPage != nil {
		response.SummaryPage = &pageRefResponse{
			ID:    summary.SummaryPage.ID.String(),
			Path:  summary.SummaryPage.Path,
			Title: summary.SummaryPage.Title,
		}
	}
	if summary.LatestJob != nil {
		response.LatestJob = &jobRefResponse{
			ID:        summary.LatestJob.ID.String(),
			Status:    summary.LatestJob.Status,
			Attempts:  summary.LatestJob.Attempts,
			LastError: summary.LatestJob.LastError,
		}
	}
	return response
}

func pageSummaryFromDomain(page domain.PageSummary) pageSummaryResponse {
	return pageSummaryResponse{
		ID:              page.ID.String(),
		Path:            page.Path,
		Type:            page.Type,
		Title:           page.Title,
		Status:          page.Status,
		ReviewState:     page.ReviewState,
		SourceID:        nullableUUIDString(page.SourceID),
		CurrentRevision: page.CurrentRevision,
		CreatedAt:       page.CreatedAt,
		UpdatedAt:       page.UpdatedAt,
		ClaimCount:      page.ClaimCount,
	}
}

func pageDetailFromDomain(detail domain.PageDetail) pageDetailResponse {
	response := pageDetailResponse{
		ID:              detail.ID.String(),
		Path:            detail.Path,
		Type:            detail.Type,
		Title:           detail.Title,
		Content:         detail.Content,
		Status:          detail.Status,
		ReviewState:     detail.ReviewState,
		SourceID:        nullableUUIDString(detail.SourceID),
		CurrentRevision: detail.CurrentRevision,
		CreatedAt:       detail.CreatedAt,
		UpdatedAt:       detail.UpdatedAt,
		ClaimCount:      len(detail.Claims),
		Claims:          make([]claimDetailResponse, 0, len(detail.Claims)),
	}
	for _, claim := range detail.Claims {
		response.Claims = append(response.Claims, claimDetailFromDomain(claim))
	}
	return response
}

func claimDetailFromDomain(detail domain.ClaimDetail) claimDetailResponse {
	response := claimDetailResponse{
		ID:               detail.ID.String(),
		ContentHash:      detail.ContentHash,
		Text:             detail.Text,
		Status:           detail.Status,
		Confidence:       detail.Confidence,
		ValidFrom:        detail.ValidFrom,
		ValidTo:          detail.ValidTo,
		Scope:            detail.Scope,
		ExtractorVersion: detail.ExtractorVersion,
		CreatedAt:        detail.CreatedAt,
		UpdatedAt:        detail.UpdatedAt,
		Evidence:         make([]evidenceResponse, 0, len(detail.Evidence)),
	}
	for _, evidence := range detail.Evidence {
		response.Evidence = append(response.Evidence, evidenceResponse{
			ID:               evidence.ID.String(),
			ClaimID:          evidence.ClaimID.String(),
			SpanID:           evidence.SpanID.String(),
			Quote:            evidence.Quote,
			SupportType:      evidence.SupportType,
			ExtractorVersion: evidence.ExtractorVersion,
			CreatedAt:        evidence.CreatedAt,
			Span: spanReferenceResponse{
				ID:          evidence.SpanID.String(),
				SourceID:    evidence.SourceID.String(),
				Ordinal:     evidence.SpanOrdinal,
				Page:        evidence.SpanPage,
				SectionPath: evidence.SpanSectionPath,
				CharStart:   evidence.SpanCharStart,
				CharEnd:     evidence.SpanCharEnd,
				Text:        evidence.SpanText,
			},
			Source: sourceReferenceResponse{
				ID:       evidence.SourceID.String(),
				Filename: evidence.SourceFilename,
			},
		})
	}
	return response
}

func nullableUUIDString(value *uuid.UUID) *string {
	if value == nil {
		return nil
	}
	text := value.String()
	return &text
}
