package ingest

import (
	"context"
	"time"

	"github.com/google/uuid"

	"wikimemory/internal/domain"
)

// CreateSourceInput 描述需要持久化的不可变来源元数据。
type CreateSourceInput struct {
	ContentHash string
	Filename    string
	MIMEType    string
	StoragePath string
	ByteSize    int64
}

// ClaimedJob 包含已领取的摄入任务及其来源。
type ClaimedJob struct {
	Job    domain.IngestJob
	Source domain.Source
}

// CompleteIngestInput 汇总一次成功摄入需要事务写入的全部结果。
type CompleteIngestInput struct {
	SourceID   uuid.UUID
	JobID      uuid.UUID
	Spans      []domain.Span
	Claims     []domain.Claim
	Evidence   []domain.ClaimEvidence
	Page       domain.Page
	PageClaims []domain.PageClaim
}

// Repository 是摄入用例的持久化边界。
type Repository interface {
	FindSourceByHash(ctx context.Context, contentHash string) (domain.Source, bool, error)
	CreateSourceAndJob(ctx context.Context, input CreateSourceInput) (domain.Source, domain.IngestJob, bool, error)
	GetSource(ctx context.Context, id uuid.UUID) (domain.Source, error)
	GetJob(ctx context.Context, id uuid.UUID) (domain.IngestJob, error)
	ListSourceSummaries(ctx context.Context) ([]domain.SourceSummary, error)
	ListPages(ctx context.Context, sourceID *uuid.UUID) ([]domain.PageSummary, error)
	GetPageDetail(ctx context.Context, id uuid.UUID) (domain.PageDetail, error)
	GetClaimDetail(ctx context.Context, id uuid.UUID) (domain.ClaimDetail, error)
	ClaimJob(ctx context.Context, workerID string, lease time.Duration, maxAttempts int) (*ClaimedJob, error)
	CompleteIngest(ctx context.Context, input CompleteIngestInput) error
	FailJob(ctx context.Context, sourceID, jobID uuid.UUID, message string, maxAttempts int) error
}
