package ingest

import (
	"context"
	"errors"
	"io/fs"
	"log/slog"
	"os"
	"path/filepath"
	"strings"
	"time"

	"wikimemory/internal/claims"
	"wikimemory/internal/domain"
	"wikimemory/internal/parsing"
	"wikimemory/internal/wiki"
)

const (
	defaultWorkerPollInterval = time.Second
	defaultWorkerMaxAttempts  = 3
	defaultJobLease           = 10 * time.Minute
)

// Processor 负责异步解析文档的循环。
type Processor struct {
	repo         Repository
	dataDir      string
	workerID     string
	pollInterval time.Duration
	maxAttempts  int
	lease        time.Duration
	extractor    claims.Extractor
	logger       *slog.Logger
}

// NewProcessor 构造解析 Worker。
func NewProcessor(
	repo Repository,
	dataDir, workerID string,
	pollInterval time.Duration,
	maxAttempts int,
	extractor claims.Extractor,
	logger *slog.Logger,
) *Processor {
	if pollInterval <= 0 {
		pollInterval = defaultWorkerPollInterval
	}
	if maxAttempts <= 0 {
		maxAttempts = defaultWorkerMaxAttempts
	}
	if extractor == nil {
		extractor = claims.NewFakeExtractor()
	}
	if logger == nil {
		logger = slog.Default()
	}
	return &Processor{
		repo:         repo,
		dataDir:      dataDir,
		workerID:     workerID,
		pollInterval: pollInterval,
		maxAttempts:  maxAttempts,
		lease:        defaultJobLease,
		extractor:    extractor,
		logger:       logger,
	}
}

// Run 持续领取并处理摄入任务，直到上下文被取消。
func (p *Processor) Run(ctx context.Context) error {
	for {
		if ctx.Err() != nil {
			return nil
		}

		claimed, err := p.repo.ClaimJob(ctx, p.workerID, p.lease, p.maxAttempts)
		if err != nil {
			if ctx.Err() != nil {
				return nil
			}
			p.logger.Error("领取摄入任务失败", "error", err)
			if !waitFor(ctx, p.pollInterval) {
				return nil
			}
			continue
		}
		if claimed == nil {
			if !waitFor(ctx, p.pollInterval) {
				return nil
			}
			continue
		}

		p.process(ctx, claimed)
	}
}

func (p *Processor) process(ctx context.Context, claimed *ClaimedJob) {
	logger := p.logger.With(
		"job_id", claimed.Job.ID.String(),
		"source_id", claimed.Source.ID.String(),
	)

	spans, err := p.parseSource(claimed.Source)
	if err != nil {
		if ctx.Err() != nil {
			return
		}
		p.fail(ctx, claimed, truncateMessage(err.Error()), err, logger)
		return
	}

	candidates, err := p.extractor.Extract(ctx, spans)
	if err != nil {
		if ctx.Err() != nil {
			return
		}
		p.fail(ctx, claimed, "抽取 Claim 失败", err, logger)
		return
	}
	claimModels, evidence := claims.Materialize(spans, candidates, p.extractor.Version())

	pageSource := claimed.Source
	pageSource.ParseStatus = domain.SourceParseParsed
	page, pageClaims := wiki.BuildSourcePage(pageSource, spans, claimModels, evidence)

	err = p.repo.CompleteIngest(ctx, CompleteIngestInput{
		SourceID:   claimed.Source.ID,
		JobID:      claimed.Job.ID,
		Spans:      spans,
		Claims:     claimModels,
		Evidence:   evidence,
		Page:       page,
		PageClaims: pageClaims,
	})
	if err != nil {
		if ctx.Err() != nil {
			return
		}
		p.fail(ctx, claimed, "保存摄入结果失败", err, logger)
		return
	}

	logger.Info(
		"摄入任务成功",
		"spans", len(spans),
		"claims", len(claimModels),
		"evidence", len(evidence),
	)
}

func (p *Processor) fail(ctx context.Context, claimed *ClaimedJob, message string, cause error, logger *slog.Logger) {
	if err := p.repo.FailJob(ctx, claimed.Source.ID, claimed.Job.ID, message, p.maxAttempts); err != nil {
		logger.Error("记录摄入任务失败", "error", err, "cause", cause)
		return
	}
	logger.Warn("摄入任务失败", "message", message, "cause", cause)
}

func (p *Processor) parseSource(source domain.Source) ([]domain.Span, error) {
	if !parsing.IsSupported(source.Filename) {
		return nil, parsing.ErrUnsupportedFileType
	}

	filePath, err := p.sourceFilePath(source.StoragePath)
	if err != nil {
		return nil, err
	}

	data, err := os.ReadFile(filePath)
	if err != nil {
		if errors.Is(err, fs.ErrNotExist) {
			return nil, errors.New("来源文件不存在")
		}
		return nil, errors.New("读取来源文件失败")
	}

	parsed, err := parsing.Parse(source.Filename, data)
	if err != nil {
		return nil, err
	}

	spans := make([]domain.Span, len(parsed))
	for i := range parsed {
		spans[i] = domain.Span{
			ID:          domain.SpanID(source.ID, parsed[i].Ordinal, parsed[i].Checksum),
			SourceID:    source.ID,
			Ordinal:     parsed[i].Ordinal,
			Page:        parsed[i].Page,
			SectionPath: parsed[i].SectionPath,
			CharStart:   parsed[i].CharStart,
			CharEnd:     parsed[i].CharEnd,
			Text:        parsed[i].Text,
			Checksum:    parsed[i].Checksum,
		}
	}
	return spans, nil
}

func (p *Processor) sourceFilePath(storagePath string) (string, error) {
	if storagePath == "" {
		return "", errors.New("来源存储路径为空")
	}

	cleanStoragePath := filepath.Clean(filepath.FromSlash(storagePath))
	if filepath.IsAbs(cleanStoragePath) {
		return "", errors.New("来源存储路径无效")
	}

	base := filepath.Clean(p.dataDir)
	fullPath := filepath.Join(base, cleanStoragePath)
	rel, err := filepath.Rel(base, fullPath)
	if err != nil || rel == ".." || strings.HasPrefix(rel, ".."+string(os.PathSeparator)) {
		return "", errors.New("来源存储路径无效")
	}
	return fullPath, nil
}

func waitFor(ctx context.Context, duration time.Duration) bool {
	timer := time.NewTimer(duration)
	defer timer.Stop()
	select {
	case <-ctx.Done():
		return false
	case <-timer.C:
		return true
	}
}

func truncateMessage(message string) string {
	const maxRunes = 1000
	runes := []rune(message)
	if len(runes) <= maxRunes {
		return message
	}
	return string(runes[:maxRunes])
}
