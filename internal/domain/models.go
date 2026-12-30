package domain

import (
	"time"

	"github.com/google/uuid"
)

const (
	SourceParsePending = "pending"
	SourceParseParsed  = "parsed"
	SourceParseFailed  = "failed"

	JobQueued      = "queued"
	JobRunning     = "running"
	JobSucceeded   = "succeeded"
	JobFailed      = "failed"
	JobNeedsReview = "needs_review"
)

// Source 表示一个不可变的已上传文档版本。
type Source struct {
	ID          uuid.UUID
	ContentHash string
	Filename    string
	MIMEType    string
	StoragePath string
	ByteSize    int64
	PageCount   *int
	ParseStatus string
	CreatedAt   time.Time
	UpdatedAt   time.Time
}

// Span 是来源中最小的可引用证据单元。
type Span struct {
	ID          uuid.UUID
	SourceID    uuid.UUID
	Ordinal     int
	Page        *int
	SectionPath *string
	CharStart   int
	CharEnd     int
	Text        string
	Checksum    string
	CreatedAt   time.Time
}

// IngestJob 记录来源的解析任务状态。
type IngestJob struct {
	ID          uuid.UUID
	SourceID    uuid.UUID
	Status      string
	Attempts    int
	LastError   *string
	RunAfter    time.Time
	LockedBy    *string
	LockedUntil *time.Time
	CreatedAt   time.Time
	UpdatedAt   time.Time
}
