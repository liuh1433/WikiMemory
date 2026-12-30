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

// Repository 是摄入用例的持久化边界。
type Repository interface {
	FindSourceByHash(ctx context.Context, contentHash string) (domain.Source, bool, error)
	CreateSourceAndJob(ctx context.Context, input CreateSourceInput) (domain.Source, domain.IngestJob, bool, error)
	GetSource(ctx context.Context, id uuid.UUID) (domain.Source, error)
	GetJob(ctx context.Context, id uuid.UUID) (domain.IngestJob, error)
	ClaimJob(ctx context.Context, workerID string, lease time.Duration, maxAttempts int) (*ClaimedJob, error)
	CompleteParse(ctx context.Context, sourceID, jobID uuid.UUID, spans []domain.Span) error
	FailJob(ctx context.Context, sourceID, jobID uuid.UUID, message string, maxAttempts int) error
}
