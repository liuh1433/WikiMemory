package domain

import (
	"time"

	"github.com/google/uuid"
)

// PageRef 是来源列表中的摘要页引用。
type PageRef struct {
	ID    uuid.UUID
	Path  string
	Title string
}

// JobRef 是来源列表中的最近任务引用。
type JobRef struct {
	ID        uuid.UUID
	Status    string
	Attempts  int
	LastError *string
}

// SourceSummary 是来源列表使用的聚合视图。
type SourceSummary struct {
	Source
	SpanCount   int
	ClaimCount  int
	SummaryPage *PageRef
	LatestJob   *JobRef
}

// PageSummary 是页面列表使用的摘要视图，不携带页面正文。
type PageSummary struct {
	ID              uuid.UUID
	Path            string
	Type            string
	Title           string
	Status          string
	ReviewState     string
	SourceID        *uuid.UUID
	CurrentRevision int
	CreatedAt       time.Time
	UpdatedAt       time.Time
	ClaimCount      int
}

// EvidenceDetail 是 Claim 证据及对应 Span 的聚合视图。
type EvidenceDetail struct {
	ClaimEvidence
	SourceID        uuid.UUID
	SourceFilename  string
	SpanOrdinal     int
	SpanPage        *int
	SpanSectionPath *string
	SpanCharStart   int
	SpanCharEnd     int
	SpanText        string
}

// ClaimDetail 是 Claim 及其全部证据。
type ClaimDetail struct {
	Claim
	Evidence []EvidenceDetail
}

// PageDetail 是页面、正文及其引用的 Claim。
type PageDetail struct {
	Page
	Claims []ClaimDetail
}
