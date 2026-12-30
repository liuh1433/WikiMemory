package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/google/uuid"

	"wikimemory/internal/domain"
	"wikimemory/internal/ingest"
)

const testAPIKey = "test-api-key"

type fakeService struct {
	uploadResult   ingest.UploadResult
	uploadErr      error
	source         domain.Source
	sourceErr      error
	job            domain.IngestJob
	jobErr         error
	lastInput      ingest.UploadInput
	documents      []domain.SourceSummary
	documentsErr   error
	pages          []domain.PageSummary
	pagesErr       error
	pageDetail     domain.PageDetail
	pageErr        error
	claimDetail    domain.ClaimDetail
	claimErr       error
	lastPageSource *uuid.UUID
}

func (f *fakeService) Upload(_ context.Context, input ingest.UploadInput) (ingest.UploadResult, error) {
	f.lastInput = input
	return f.uploadResult, f.uploadErr
}

func (f *fakeService) Source(_ context.Context, _ uuid.UUID) (domain.Source, error) {
	return f.source, f.sourceErr
}

func (f *fakeService) Job(_ context.Context, _ uuid.UUID) (domain.IngestJob, error) {
	return f.job, f.jobErr
}

func (f *fakeService) ListDocuments(_ context.Context) ([]domain.SourceSummary, error) {
	return f.documents, f.documentsErr
}

func (f *fakeService) ListPages(_ context.Context, sourceID *uuid.UUID) ([]domain.PageSummary, error) {
	f.lastPageSource = sourceID
	return f.pages, f.pagesErr
}

func (f *fakeService) Page(_ context.Context, _ uuid.UUID) (domain.PageDetail, error) {
	return f.pageDetail, f.pageErr
}

func (f *fakeService) Claim(_ context.Context, _ uuid.UUID) (domain.ClaimDetail, error) {
	return f.claimDetail, f.claimErr
}

func TestHealthz(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	rec := httptest.NewRecorder()

	NewHandler(Deps{}).ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
	}

	var body map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode body: %v", err)
	}
	if body["status"] != "ok" {
		t.Fatalf("status body = %q, want ok", body["status"])
	}
}

func TestHealthzRejectsNonGET(t *testing.T) {
	req := httptest.NewRequest(http.MethodPost, "/healthz", nil)
	rec := httptest.NewRecorder()

	NewHandler(Deps{}).ServeHTTP(rec, req)

	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusMethodNotAllowed)
	}
}

func TestProtectedRouteRequiresConfiguredKey(t *testing.T) {
	req := httptest.NewRequest(http.MethodPost, "/api/v1/documents", nil)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: &fakeService{}}).ServeHTTP(rec, req)

	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusServiceUnavailable)
	}
}

func TestProtectedRouteRejectsInvalidKey(t *testing.T) {
	req := httptest.NewRequest(http.MethodPost, "/api/v1/documents", nil)
	req.Header.Set("X-API-Key", "wrong")
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: &fakeService{}, APIKey: testAPIKey}).ServeHTTP(rec, req)

	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusUnauthorized)
	}
}

func TestUploadDocument(t *testing.T) {
	sourceID := uuid.New()
	jobID := uuid.New()
	now := time.Now().UTC()
	service := &fakeService{
		uploadResult: ingest.UploadResult{
			Source: domain.Source{
				ID:          sourceID,
				ContentHash: "hash",
				Filename:    "notes.md",
				MIMEType:    "text/markdown; charset=utf-8",
				ByteSize:    12,
				ParseStatus: domain.SourceParsePending,
				CreatedAt:   now,
				UpdatedAt:   now,
			},
			Job: domain.IngestJob{
				ID:        jobID,
				SourceID:  sourceID,
				Status:    domain.JobQueued,
				Attempts:  0,
				RunAfter:  now,
				CreatedAt: now,
				UpdatedAt: now,
			},
		},
	}

	req := multipartRequest(t, "notes.md", []byte("# 标题\n"))
	req.Header.Set("X-API-Key", testAPIKey)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: service, APIKey: testAPIKey, MaxUploadBytes: 1 << 20}).ServeHTTP(rec, req)

	if rec.Code != http.StatusAccepted {
		t.Fatalf("status = %d, want %d: %s", rec.Code, http.StatusAccepted, rec.Body.String())
	}
	if got := rec.Header().Get("Location"); got != "/api/v1/jobs/"+jobID.String() {
		t.Fatalf("Location = %q", got)
	}
	if string(service.lastInput.Data) != "# 标题\n" {
		t.Fatalf("service data = %q", service.lastInput.Data)
	}
	if service.lastInput.Filename != "notes.md" {
		t.Fatalf("service filename = %q", service.lastInput.Filename)
	}

	var body uploadResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode body: %v", err)
	}
	if body.Duplicate {
		t.Fatal("Duplicate = true, want false")
	}
	if body.Source.ID != sourceID.String() {
		t.Fatalf("source id = %q", body.Source.ID)
	}
	if body.Job == nil || body.Job.ID != jobID.String() {
		t.Fatalf("job = %#v", body.Job)
	}
}

func TestUploadDuplicateDocument(t *testing.T) {
	sourceID := uuid.New()
	service := &fakeService{
		uploadResult: ingest.UploadResult{
			Source: domain.Source{
				ID:          sourceID,
				Filename:    "notes.md",
				ParseStatus: domain.SourceParseParsed,
			},
			Duplicate: true,
		},
	}

	req := multipartRequest(t, "notes.md", []byte("hello"))
	req.Header.Set("X-API-Key", testAPIKey)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: service, APIKey: testAPIKey}).ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
	}
	var body uploadResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode body: %v", err)
	}
	if !body.Duplicate {
		t.Fatal("Duplicate = false, want true")
	}
	if body.Job != nil {
		t.Fatalf("job = %#v, want nil", body.Job)
	}
}

func TestUploadRejectsOversizedFile(t *testing.T) {
	req := multipartRequest(t, "notes.md", []byte("too large"))
	req.Header.Set("X-API-Key", testAPIKey)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: &fakeService{}, APIKey: testAPIKey, MaxUploadBytes: 3}).ServeHTTP(rec, req)

	if rec.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusRequestEntityTooLarge)
	}
}

func TestUploadMapsUnsupportedFileType(t *testing.T) {
	service := &fakeService{uploadErr: ingest.ErrUnsupportedFileType}
	req := multipartRequest(t, "notes.pdf", []byte("pdf"))
	req.Header.Set("X-API-Key", testAPIKey)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: service, APIKey: testAPIKey}).ServeHTTP(rec, req)

	if rec.Code != http.StatusUnsupportedMediaType {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusUnsupportedMediaType)
	}
	assertErrorCode(t, rec, "unsupported_media_type")
}

func TestGetDocument(t *testing.T) {
	sourceID := uuid.New()
	service := &fakeService{source: domain.Source{
		ID:          sourceID,
		Filename:    "notes.md",
		ParseStatus: domain.SourceParseParsed,
	}}
	req := httptest.NewRequest(http.MethodGet, "/api/v1/documents/"+sourceID.String(), nil)
	req.Header.Set("X-API-Key", testAPIKey)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: service, APIKey: testAPIKey}).ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
	}
	var body sourceResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode body: %v", err)
	}
	if body.ID != sourceID.String() {
		t.Fatalf("id = %q", body.ID)
	}
}

func TestGetDocumentNotFound(t *testing.T) {
	service := &fakeService{sourceErr: domain.ErrNotFound}
	req := httptest.NewRequest(http.MethodGet, "/api/v1/documents/"+uuid.NewString(), nil)
	req.Header.Set("X-API-Key", testAPIKey)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: service, APIKey: testAPIKey}).ServeHTTP(rec, req)

	if rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusNotFound)
	}
}

func TestGetDocumentInvalidID(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/v1/documents/not-a-uuid", nil)
	req.Header.Set("X-API-Key", testAPIKey)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: &fakeService{}, APIKey: testAPIKey}).ServeHTTP(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusBadRequest)
	}
}

func TestGetJob(t *testing.T) {
	jobID := uuid.New()
	sourceID := uuid.New()
	service := &fakeService{job: domain.IngestJob{
		ID:       jobID,
		SourceID: sourceID,
		Status:   domain.JobSucceeded,
	}}
	req := httptest.NewRequest(http.MethodGet, "/api/v1/jobs/"+jobID.String(), nil)
	req.Header.Set("X-API-Key", testAPIKey)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: service, APIKey: testAPIKey}).ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
	}
	var body jobResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode body: %v", err)
	}
	if body.ID != jobID.String() || body.Status != domain.JobSucceeded {
		t.Fatalf("job = %#v", body)
	}
}

func TestListDocuments(t *testing.T) {
	sourceID := uuid.New()
	pageID := uuid.New()
	jobID := uuid.New()
	now := time.Now().UTC()
	service := &fakeService{documents: []domain.SourceSummary{{
		Source: domain.Source{
			ID:          sourceID,
			ContentHash: "hash",
			Filename:    "notes.md",
			MIMEType:    "text/markdown; charset=utf-8",
			ByteSize:    12,
			ParseStatus: domain.SourceParseParsed,
			CreatedAt:   now,
			UpdatedAt:   now,
		},
		SpanCount:  2,
		ClaimCount: 3,
		SummaryPage: &domain.PageRef{
			ID:    pageID,
			Path:  "sources/" + sourceID.String() + ".md",
			Title: "来源：notes.md",
		},
		LatestJob: &domain.JobRef{
			ID:       jobID,
			Status:   domain.JobSucceeded,
			Attempts: 1,
		},
	}}}

	req := httptest.NewRequest(http.MethodGet, "/api/v1/documents", nil)
	req.Header.Set("X-API-Key", testAPIKey)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: service, APIKey: testAPIKey}).ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d: %s", rec.Code, http.StatusOK, rec.Body.String())
	}
	var body documentListResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode body: %v", err)
	}
	if len(body.Documents) != 1 {
		t.Fatalf("len(documents) = %d, want 1", len(body.Documents))
	}
	document := body.Documents[0]
	if document.ID != sourceID.String() || document.SpanCount != 2 || document.ClaimCount != 3 {
		t.Fatalf("document = %#v", document)
	}
	if document.SummaryPage == nil || document.SummaryPage.ID != pageID.String() {
		t.Fatalf("summary page = %#v", document.SummaryPage)
	}
	if document.LatestJob == nil || document.LatestJob.Status != domain.JobSucceeded {
		t.Fatalf("latest job = %#v", document.LatestJob)
	}
}

func TestListPagesWithSourceFilter(t *testing.T) {
	sourceID := uuid.New()
	pageID := uuid.New()
	now := time.Now().UTC()
	service := &fakeService{pages: []domain.PageSummary{{
		ID:              pageID,
		Path:            "sources/" + sourceID.String() + ".md",
		Type:            domain.PageTypeSource,
		Title:           "来源：notes.md",
		Status:          domain.PageStatusPublished,
		ReviewState:     domain.PageReviewAuto,
		SourceID:        &sourceID,
		CurrentRevision: 2,
		CreatedAt:       now,
		UpdatedAt:       now,
		ClaimCount:      3,
	}}}

	req := httptest.NewRequest(http.MethodGet, "/api/v1/pages?source_id="+sourceID.String(), nil)
	req.Header.Set("X-API-Key", testAPIKey)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: service, APIKey: testAPIKey}).ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d: %s", rec.Code, http.StatusOK, rec.Body.String())
	}
	if service.lastPageSource == nil || *service.lastPageSource != sourceID {
		t.Fatalf("page source filter = %v, want %s", service.lastPageSource, sourceID)
	}
	var body pageListResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode body: %v", err)
	}
	if len(body.Pages) != 1 || body.Pages[0].ClaimCount != 3 {
		t.Fatalf("pages = %#v", body.Pages)
	}
}

func TestListPagesRejectsInvalidSourceFilter(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/v1/pages?source_id=not-a-uuid", nil)
	req.Header.Set("X-API-Key", testAPIKey)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: &fakeService{}, APIKey: testAPIKey}).ServeHTTP(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusBadRequest)
	}
}

func TestGetPageDetail(t *testing.T) {
	pageID := uuid.New()
	sourceID := uuid.New()
	claimID := uuid.New()
	spanID := uuid.New()
	now := time.Now().UTC()
	service := &fakeService{pageDetail: domain.PageDetail{
		Page: domain.Page{
			ID:              pageID,
			Path:            "sources/" + sourceID.String() + ".md",
			Type:            domain.PageTypeSource,
			Title:           "来源：notes.md",
			Content:         "# 来源：notes.md",
			Status:          domain.PageStatusPublished,
			ReviewState:     domain.PageReviewAuto,
			SourceID:        &sourceID,
			CurrentRevision: 1,
			CreatedAt:       now,
			UpdatedAt:       now,
		},
		Claims: []domain.ClaimDetail{{
			Claim: domain.Claim{
				ID:          claimID,
				ContentHash: "claim-hash",
				Text:        "第一句事实。",
				Status:      domain.ClaimActive,
				Confidence:  0.6,
			},
			Evidence: []domain.EvidenceDetail{{
				ClaimEvidence: domain.ClaimEvidence{
					ID:          uuid.New(),
					ClaimID:     claimID,
					SpanID:      spanID,
					Quote:       "第一句事实。",
					SupportType: "supports",
				},
				SourceID:       sourceID,
				SourceFilename: "notes.md",
				SpanOrdinal:    0,
				SpanCharStart:  0,
				SpanCharEnd:    6,
				SpanText:       "第一句事实。",
			}},
		}},
	}}

	req := httptest.NewRequest(http.MethodGet, "/api/v1/pages/"+pageID.String(), nil)
	req.Header.Set("X-API-Key", testAPIKey)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: service, APIKey: testAPIKey}).ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d: %s", rec.Code, http.StatusOK, rec.Body.String())
	}
	var body pageDetailResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode body: %v", err)
	}
	if body.ID != pageID.String() || body.ClaimCount != 1 || len(body.Claims) != 1 {
		t.Fatalf("page detail = %#v", body)
	}
	if len(body.Claims[0].Evidence) != 1 || body.Claims[0].Evidence[0].Source.Filename != "notes.md" {
		t.Fatalf("claims evidence = %#v", body.Claims[0].Evidence)
	}
}

func TestGetClaimDetail(t *testing.T) {
	claimID := uuid.New()
	service := &fakeService{claimDetail: domain.ClaimDetail{
		Claim: domain.Claim{
			ID:          claimID,
			ContentHash: "claim-hash",
			Text:        "第一句事实。",
			Status:      domain.ClaimActive,
			Confidence:  0.6,
		},
	}}
	req := httptest.NewRequest(http.MethodGet, "/api/v1/claims/"+claimID.String(), nil)
	req.Header.Set("X-API-Key", testAPIKey)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: service, APIKey: testAPIKey}).ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d: %s", rec.Code, http.StatusOK, rec.Body.String())
	}
	var body claimDetailResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode body: %v", err)
	}
	if body.ID != claimID.String() {
		t.Fatalf("claim id = %q", body.ID)
	}
}

func TestGetPageNotFound(t *testing.T) {
	service := &fakeService{pageErr: domain.ErrNotFound}
	req := httptest.NewRequest(http.MethodGet, "/api/v1/pages/"+uuid.NewString(), nil)
	req.Header.Set("X-API-Key", testAPIKey)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: service, APIKey: testAPIKey}).ServeHTTP(rec, req)

	if rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusNotFound)
	}
}

func TestUploadMissingFileField(t *testing.T) {
	var buf bytes.Buffer
	writer := multipart.NewWriter(&buf)
	if err := writer.WriteField("title", "no file"); err != nil {
		t.Fatalf("WriteField: %v", err)
	}
	if err := writer.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}

	req := httptest.NewRequest(http.MethodPost, "/api/v1/documents", &buf)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	req.Header.Set("X-API-Key", testAPIKey)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: &fakeService{}, APIKey: testAPIKey}).ServeHTTP(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusBadRequest)
	}
}

func TestUploadInternalErrorDoesNotLeakError(t *testing.T) {
	service := &fakeService{uploadErr: errors.New("secret database detail")}
	req := multipartRequest(t, "notes.md", []byte("hello"))
	req.Header.Set("X-API-Key", testAPIKey)
	rec := httptest.NewRecorder()

	NewHandler(Deps{Service: service, APIKey: testAPIKey}).ServeHTTP(rec, req)

	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusInternalServerError)
	}
	if bytes.Contains(rec.Body.Bytes(), []byte("secret database detail")) {
		t.Fatalf("internal error leaked in response: %s", rec.Body.String())
	}
}

func multipartRequest(t *testing.T, filename string, content []byte) *http.Request {
	t.Helper()
	var buf bytes.Buffer
	writer := multipart.NewWriter(&buf)
	part, err := writer.CreateFormFile("file", filename)
	if err != nil {
		t.Fatalf("CreateFormFile: %v", err)
	}
	if _, err := part.Write(content); err != nil {
		t.Fatalf("write file: %v", err)
	}
	if err := writer.Close(); err != nil {
		t.Fatalf("close multipart writer: %v", err)
	}

	req := httptest.NewRequest(http.MethodPost, "/api/v1/documents", &buf)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	return req
}

func assertErrorCode(t *testing.T, rec *httptest.ResponseRecorder, want string) {
	t.Helper()
	var body errorEnvelope
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode error body: %v", err)
	}
	if body.Error.Code != want {
		t.Fatalf("error code = %q, want %q", body.Error.Code, want)
	}
}
