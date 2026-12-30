package httpapi

import (
	"errors"
	"io"
	"log/slog"
	"net/http"
	"time"

	"github.com/google/uuid"

	"wikimemory/internal/domain"
	"wikimemory/internal/ingest"
)

const (
	multipartMemory   = int64(8 << 20)
	multipartOverhead = int64(1 << 20)
)

type sourceResponse struct {
	ID          string    `json:"id"`
	ContentHash string    `json:"content_hash"`
	Filename    string    `json:"filename"`
	MIMEType    string    `json:"mime_type"`
	ByteSize    int64     `json:"byte_size"`
	PageCount   *int      `json:"page_count"`
	ParseStatus string    `json:"parse_status"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type jobResponse struct {
	ID        string    `json:"id"`
	SourceID  string    `json:"source_id"`
	Status    string    `json:"status"`
	Attempts  int       `json:"attempts"`
	LastError *string   `json:"last_error"`
	RunAfter  time.Time `json:"run_after"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type uploadResponse struct {
	Duplicate bool           `json:"duplicate"`
	Source    sourceResponse `json:"source"`
	Job       *jobResponse   `json:"job,omitempty"`
}

func (h *handler) uploadDocument(w http.ResponseWriter, r *http.Request) {
	if h.service == nil {
		writeError(w, http.StatusInternalServerError, "internal_error", "服务器内部错误")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, h.maxUploadBytes+multipartOverhead)
	if err := r.ParseMultipartForm(multipartMemory); err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			writeError(w, http.StatusRequestEntityTooLarge, "payload_too_large", "上传文件过大")
			return
		}
		writeError(w, http.StatusBadRequest, "invalid_request", "上传请求格式无效")
		return
	}
	if r.MultipartForm != nil {
		defer r.MultipartForm.RemoveAll()
	}

	file, header, err := r.FormFile("file")
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_request", "缺少 file 字段")
		return
	}
	defer file.Close()

	if header.Size > h.maxUploadBytes {
		writeError(w, http.StatusRequestEntityTooLarge, "payload_too_large", "上传文件过大")
		return
	}

	data, err := io.ReadAll(io.LimitReader(file, h.maxUploadBytes+1))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_request", "读取上传文件失败")
		return
	}
	if int64(len(data)) > h.maxUploadBytes {
		writeError(w, http.StatusRequestEntityTooLarge, "payload_too_large", "上传文件过大")
		return
	}

	result, err := h.service.Upload(r.Context(), ingest.UploadInput{
		Filename: header.Filename,
		Data:     data,
	})
	if err != nil {
		h.writeIngestError(w, err)
		return
	}

	response := uploadResponse{
		Duplicate: result.Duplicate,
		Source:    sourceResponseFromDomain(result.Source),
	}
	status := http.StatusAccepted
	if result.Duplicate {
		status = http.StatusOK
	} else {
		response.Job = jobResponseFromDomain(result.Job)
		w.Header().Set("Location", "/api/v1/jobs/"+result.Job.ID.String())
	}

	writeJSON(w, status, response)
}

func (h *handler) getDocument(w http.ResponseWriter, r *http.Request) {
	if h.service == nil {
		writeError(w, http.StatusInternalServerError, "internal_error", "服务器内部错误")
		return
	}

	id, err := uuid.Parse(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_request", "无效的文档 ID")
		return
	}

	source, err := h.service.Source(r.Context(), id)
	if err != nil {
		h.writeIngestError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, sourceResponseFromDomain(source))
}

func (h *handler) getJob(w http.ResponseWriter, r *http.Request) {
	if h.service == nil {
		writeError(w, http.StatusInternalServerError, "internal_error", "服务器内部错误")
		return
	}

	id, err := uuid.Parse(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_request", "无效的任务 ID")
		return
	}

	job, err := h.service.Job(r.Context(), id)
	if err != nil {
		h.writeIngestError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, jobResponseFromDomain(job))
}

func (h *handler) writeIngestError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, domain.ErrNotFound):
		writeError(w, http.StatusNotFound, "not_found", "资源不存在")
	case errors.Is(err, ingest.ErrEmptyFile):
		writeError(w, http.StatusBadRequest, "invalid_request", "上传文件为空")
	case errors.Is(err, ingest.ErrInvalidUTF8):
		writeError(w, http.StatusBadRequest, "invalid_request", "文件不是 UTF-8 文本")
	case errors.Is(err, ingest.ErrInvalidFilename):
		writeError(w, http.StatusBadRequest, "invalid_request", "文件名无效")
	case errors.Is(err, ingest.ErrUnsupportedFileType):
		writeError(w, http.StatusUnsupportedMediaType, "unsupported_media_type", "当前仅支持 Markdown 和 TXT 文件")
	case errors.Is(err, ingest.ErrFileTooLarge):
		writeError(w, http.StatusRequestEntityTooLarge, "payload_too_large", "上传文件过大")
	default:
		slog.Error("处理请求失败", "error", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "服务器内部错误")
	}
}

func sourceResponseFromDomain(source domain.Source) sourceResponse {
	return sourceResponse{
		ID:          source.ID.String(),
		ContentHash: source.ContentHash,
		Filename:    source.Filename,
		MIMEType:    source.MIMEType,
		ByteSize:    source.ByteSize,
		PageCount:   source.PageCount,
		ParseStatus: source.ParseStatus,
		CreatedAt:   source.CreatedAt,
		UpdatedAt:   source.UpdatedAt,
	}
}

func jobResponseFromDomain(job domain.IngestJob) *jobResponse {
	return &jobResponse{
		ID:        job.ID.String(),
		SourceID:  job.SourceID.String(),
		Status:    job.Status,
		Attempts:  job.Attempts,
		LastError: job.LastError,
		RunAfter:  job.RunAfter,
		CreatedAt: job.CreatedAt,
		UpdatedAt: job.UpdatedAt,
	}
}
