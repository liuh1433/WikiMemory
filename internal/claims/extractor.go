package claims

import (
	"context"

	"github.com/google/uuid"

	"wikimemory/internal/domain"
)

// Evidence 是候选 Claim 引用的证据片段。
type Evidence struct {
	SpanID      uuid.UUID
	Quote       string
	SupportType string
}

// Candidate 是抽取器输出、尚未写入数据库的 Claim。
type Candidate struct {
	Text       string
	Confidence float64
	Evidence   []Evidence
}

// Extractor 是可插拔的 Claim 抽取接口。
type Extractor interface {
	Version() string
	Extract(ctx context.Context, spans []domain.Span) ([]Candidate, error)
}
