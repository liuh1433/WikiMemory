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

	ClaimActive      = "active"
	ClaimSuperseded  = "superseded"
	ClaimContested   = "contested"
	ClaimDeprecated  = "deprecated"
	ClaimNeedsReview = "needs_review"
	ClaimRejected    = "rejected"

	PageTypeSource  = "source"
	PageTypeConcept = "concept"
	PageTypeEntity  = "entity"
	PageTypeTopic   = "topic"
	PageTypeIndex   = "index"

	PageStatusDraft     = "draft"
	PageStatusPublished = "published"
	PageStatusStale     = "stale"

	PageReviewAuto        = "auto"
	PageReviewNeedsReview = "needs_review"
	PageReviewApproved    = "approved"
	PageReviewRejected    = "rejected"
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

// Claim 表示一条原子、可核验的事实。
type Claim struct {
	ID               uuid.UUID
	ContentHash      string
	Text             string
	Status           string
	Confidence       float64
	ValidFrom        *time.Time
	ValidTo          *time.Time
	Scope            *string
	ExtractorVersion string
	CreatedAt        time.Time
	UpdatedAt        time.Time
}

// ClaimEvidence 表示 Claim 与证据块之间的支撑关系。
type ClaimEvidence struct {
	ID               uuid.UUID
	ClaimID          uuid.UUID
	SpanID           uuid.UUID
	Quote            string
	SupportType      string
	ExtractorVersion string
	CreatedAt        time.Time
}

// Page 表示一个由 Claim 编译得到的 Wiki 页面。
type Page struct {
	ID              uuid.UUID
	Path            string
	Type            string
	Title           string
	Content         string
	Status          string
	ReviewState     string
	SourceID        *uuid.UUID
	CurrentRevision int
	CreatedAt       time.Time
	UpdatedAt       time.Time
}

// PageClaim 表示页面引用了哪些 Claim。
type PageClaim struct {
	PageID    uuid.UUID
	ClaimID   uuid.UUID
	Section   string
	SortOrder int
}
