package postgres

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"wikimemory/internal/domain"
	"wikimemory/internal/ingest"
)

const (
	sourceColumns = `id::text, content_hash, filename, mime_type, storage_path, byte_size, page_count, parse_status, created_at, updated_at`
	jobColumns    = `id::text, source_id::text, status, attempts, last_error, run_after, locked_by, locked_until, created_at, updated_at`
)

var _ ingest.Repository = (*Store)(nil)

// Store 将 WikiMemory 领域对象持久化到 PostgreSQL。
type Store struct {
	pool *pgxpool.Pool
}

// New 构造 PostgreSQL 存储实现。
func New(pool *pgxpool.Pool) *Store {
	return &Store{pool: pool}
}

// FindSourceByHash 按内容哈希查询已有来源，用于上传幂等。
func (s *Store) FindSourceByHash(ctx context.Context, contentHash string) (domain.Source, bool, error) {
	source, err := scanSource(s.pool.QueryRow(ctx,
		`SELECT `+sourceColumns+` FROM source WHERE content_hash = $1`,
		contentHash,
	))
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Source{}, false, nil
	}
	if err != nil {
		return domain.Source{}, false, err
	}
	return source, true, nil
}

// CreateSourceAndJob 在一个事务中保存来源并创建排队任务。
func (s *Store) CreateSourceAndJob(ctx context.Context, input ingest.CreateSourceInput) (domain.Source, domain.IngestJob, bool, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return domain.Source{}, domain.IngestJob{}, false, err
	}
	defer tx.Rollback(ctx)

	sourceRow := tx.QueryRow(ctx, `
		INSERT INTO source (content_hash, filename, mime_type, storage_path, byte_size)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (content_hash) DO NOTHING
		RETURNING `+sourceColumns,
		input.ContentHash, input.Filename, input.MIMEType, input.StoragePath, input.ByteSize,
	)

	source, err := scanSource(sourceRow)
	if errors.Is(err, pgx.ErrNoRows) {
		existing, findErr := scanSource(tx.QueryRow(ctx,
			`SELECT `+sourceColumns+` FROM source WHERE content_hash = $1`,
			input.ContentHash,
		))
		if findErr != nil {
			return domain.Source{}, domain.IngestJob{}, false, findErr
		}
		if err := tx.Commit(ctx); err != nil {
			return domain.Source{}, domain.IngestJob{}, false, err
		}
		return existing, domain.IngestJob{}, false, nil
	}
	if err != nil {
		return domain.Source{}, domain.IngestJob{}, false, err
	}

	job, err := scanJob(tx.QueryRow(ctx, `
		INSERT INTO ingest_job (source_id)
		VALUES ($1::uuid)
		RETURNING `+jobColumns,
		source.ID.String(),
	))
	if err != nil {
		return domain.Source{}, domain.IngestJob{}, false, err
	}

	if err := tx.Commit(ctx); err != nil {
		return domain.Source{}, domain.IngestJob{}, false, err
	}
	return source, job, true, nil
}

// GetSource 按 ID 查询来源。
func (s *Store) GetSource(ctx context.Context, id uuid.UUID) (domain.Source, error) {
	source, err := scanSource(s.pool.QueryRow(ctx,
		`SELECT `+sourceColumns+` FROM source WHERE id = $1::uuid`,
		id.String(),
	))
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Source{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.Source{}, err
	}
	return source, nil
}

// GetJob 按 ID 查询摄入任务。
func (s *Store) GetJob(ctx context.Context, id uuid.UUID) (domain.IngestJob, error) {
	job, err := scanJob(s.pool.QueryRow(ctx,
		`SELECT `+jobColumns+` FROM ingest_job WHERE id = $1::uuid`,
		id.String(),
	))
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.IngestJob{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.IngestJob{}, err
	}
	return job, nil
}

// ClaimJob 锁定下一条可执行任务并标记为运行中。
func (s *Store) ClaimJob(ctx context.Context, workerID string, lease time.Duration, maxAttempts int) (*ingest.ClaimedJob, error) {
	leaseSeconds := int(lease / time.Second)
	if leaseSeconds <= 0 {
		leaseSeconds = 60
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var jobID string
	err = tx.QueryRow(ctx, `
		WITH candidate AS (
			SELECT id
			FROM ingest_job
			WHERE attempts < $3
			  AND (
				(status = 'queued' AND run_after <= now())
				OR (status = 'running' AND locked_until IS NOT NULL AND locked_until < now())
			  )
			ORDER BY created_at
			FOR UPDATE SKIP LOCKED
			LIMIT 1
		)
		UPDATE ingest_job AS j
		SET status = 'running',
			attempts = j.attempts + 1,
			locked_by = $1,
			locked_until = now() + ($2::double precision * interval '1 second'),
			updated_at = now()
		FROM candidate AS c
		WHERE j.id = c.id
		RETURNING j.id::text
	`, workerID, leaseSeconds, maxAttempts).Scan(&jobID)
	if errors.Is(err, pgx.ErrNoRows) {
		if err := tx.Commit(ctx); err != nil {
			return nil, err
		}
		return nil, nil
	}
	if err != nil {
		return nil, err
	}

	job, err := scanJob(tx.QueryRow(ctx,
		`SELECT `+jobColumns+` FROM ingest_job WHERE id = $1::uuid`,
		jobID,
	))
	if err != nil {
		return nil, err
	}

	source, err := scanSource(tx.QueryRow(ctx,
		`SELECT `+sourceColumns+` FROM source WHERE id = $1::uuid`,
		job.SourceID.String(),
	))
	if err != nil {
		return nil, err
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return &ingest.ClaimedJob{Job: job, Source: source}, nil
}

// CompleteIngest 在事务中写入证据块、Claim、证据关系与来源摘要页。
func (s *Store) CompleteIngest(ctx context.Context, input ingest.CompleteIngestInput) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	oldClaimIDs, err := claimIDsForSource(ctx, tx, input.SourceID)
	if err != nil {
		return err
	}

	if _, err := tx.Exec(ctx, `DELETE FROM span WHERE source_id = $1::uuid`, input.SourceID.String()); err != nil {
		return err
	}

	for i := range input.Spans {
		span := input.Spans[i]
		spanID := span.ID
		if spanID == uuid.Nil {
			spanID = domain.SpanID(input.SourceID, span.Ordinal, span.Checksum)
		}

		if _, err := tx.Exec(ctx, `
			INSERT INTO span (id, source_id, ordinal, page, section_path, char_start, char_end, text, checksum)
			VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9)
		`,
			spanID.String(),
			input.SourceID.String(),
			span.Ordinal,
			nullableInt(span.Page),
			nullableString(span.SectionPath),
			span.CharStart,
			span.CharEnd,
			span.Text,
			span.Checksum,
		); err != nil {
			return err
		}
	}

	for i := range input.Claims {
		claim := input.Claims[i]
		claimID := claim.ID
		if claimID == uuid.Nil {
			claimID = domain.ClaimID(claim.ContentHash)
		}

		var storedID string
		err := tx.QueryRow(ctx, `
			INSERT INTO claim (
				id, content_hash, text, status, confidence,
				valid_from, valid_to, scope, extractor_version
			)
			VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8, $9)
			ON CONFLICT (content_hash) DO UPDATE SET
				text = EXCLUDED.text,
				status = CASE
					WHEN claim.status IN ('active', 'needs_review') THEN
						CASE WHEN GREATEST(claim.confidence, EXCLUDED.confidence) >= 0.5
							THEN 'active' ELSE 'needs_review' END
					ELSE claim.status
				END,
				confidence = GREATEST(claim.confidence, EXCLUDED.confidence),
				extractor_version = EXCLUDED.extractor_version,
				updated_at = now()
			RETURNING id::text
		`,
			claimID.String(),
			claim.ContentHash,
			claim.Text,
			claim.Status,
			claim.Confidence,
			nullableTime(claim.ValidFrom),
			nullableTime(claim.ValidTo),
			nullableString(claim.Scope),
			claim.ExtractorVersion,
		).Scan(&storedID)
		if err != nil {
			return err
		}
		if storedID != claimID.String() {
			return fmt.Errorf("Claim %s 已存在但 ID 不一致", claimID)
		}
	}

	for i := range input.Evidence {
		item := input.Evidence[i]
		if _, err := tx.Exec(ctx, `
			INSERT INTO claim_evidence (
				claim_id, span_id, quote, support_type, extractor_version
			)
			VALUES ($1::uuid, $2::uuid, $3, $4, $5)
			ON CONFLICT (claim_id, span_id, quote) DO NOTHING
		`,
			item.ClaimID.String(),
			item.SpanID.String(),
			item.Quote,
			item.SupportType,
			item.ExtractorVersion,
		); err != nil {
			return err
		}
	}

	for _, claimID := range oldClaimIDs {
		if _, err := tx.Exec(ctx, `
			DELETE FROM claim c
			WHERE c.id = $1::uuid
			  AND NOT EXISTS (SELECT 1 FROM claim_evidence ce WHERE ce.claim_id = c.id)
		`, claimID); err != nil {
			return err
		}
	}

	var pageID string
	err = tx.QueryRow(ctx, `
		INSERT INTO page (
			id, path, type, title, content, status, review_state,
			source_id, current_revision
		)
		VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8, $9)
		ON CONFLICT (path) DO UPDATE SET
			type = EXCLUDED.type,
			title = EXCLUDED.title,
			content = EXCLUDED.content,
			status = EXCLUDED.status,
			review_state = EXCLUDED.review_state,
			source_id = EXCLUDED.source_id,
			current_revision = page.current_revision + 1,
			updated_at = now()
		RETURNING id::text
	`,
		input.Page.ID.String(),
		input.Page.Path,
		input.Page.Type,
		input.Page.Title,
		input.Page.Content,
		input.Page.Status,
		input.Page.ReviewState,
		nullableUUID(input.Page.SourceID),
		input.Page.CurrentRevision,
	).Scan(&pageID)
	if err != nil {
		return err
	}

	if _, err := tx.Exec(ctx, `DELETE FROM page_claim WHERE page_id = $1::uuid`, pageID); err != nil {
		return err
	}
	for i := range input.PageClaims {
		pageClaim := input.PageClaims[i]
		if _, err := tx.Exec(ctx, `
			INSERT INTO page_claim (page_id, claim_id, section, sort_order)
			VALUES ($1::uuid, $2::uuid, $3, $4)
		`,
			pageID,
			pageClaim.ClaimID.String(),
			pageClaim.Section,
			pageClaim.SortOrder,
		); err != nil {
			return err
		}
	}

	if _, err := tx.Exec(ctx, `
		UPDATE source
		SET parse_status = 'parsed', updated_at = now()
		WHERE id = $1::uuid
	`, input.SourceID.String()); err != nil {
		return err
	}

	tag, err := tx.Exec(ctx, `
		UPDATE ingest_job
		SET status = 'succeeded',
			last_error = NULL,
			locked_by = NULL,
			locked_until = NULL,
			updated_at = now()
		WHERE id = $1::uuid
	`, input.JobID.String())
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return fmt.Errorf("摄入任务 %s 不存在", input.JobID)
	}

	return tx.Commit(ctx)
}

// FailJob 记录错误，并决定重新排队还是标记为最终失败。
func (s *Store) FailJob(ctx context.Context, sourceID, jobID uuid.UUID, message string, maxAttempts int) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	var status string
	err = tx.QueryRow(ctx, `
		UPDATE ingest_job
		SET status = CASE WHEN attempts < $1 THEN 'queued' ELSE 'failed' END,
			last_error = $2,
			run_after = CASE
				WHEN attempts < $1 THEN now() + (attempts * interval '5 seconds')
				ELSE run_after
			END,
			locked_by = NULL,
			locked_until = NULL,
			updated_at = now()
		WHERE id = $3::uuid AND status = 'running'
		RETURNING status
	`, maxAttempts, message, jobID.String()).Scan(&status)
	if errors.Is(err, pgx.ErrNoRows) {
		return fmt.Errorf("摄入任务 %s 不在运行中", jobID)
	}
	if err != nil {
		return err
	}

	sourceStatus := domain.SourceParsePending
	if status == domain.JobFailed {
		sourceStatus = domain.SourceParseFailed
	}
	if _, err := tx.Exec(ctx, `
		UPDATE source
		SET parse_status = $1, updated_at = now()
		WHERE id = $2::uuid
	`, sourceStatus, sourceID.String()); err != nil {
		return err
	}

	return tx.Commit(ctx)
}

func scanSource(row pgx.Row) (domain.Source, error) {
	var (
		id        string
		mimeType  pgtype.Text
		pageCount pgtype.Int4
		source    domain.Source
	)

	if err := row.Scan(
		&id,
		&source.ContentHash,
		&source.Filename,
		&mimeType,
		&source.StoragePath,
		&source.ByteSize,
		&pageCount,
		&source.ParseStatus,
		&source.CreatedAt,
		&source.UpdatedAt,
	); err != nil {
		return domain.Source{}, err
	}

	parsedID, err := uuid.Parse(id)
	if err != nil {
		return domain.Source{}, err
	}
	source.ID = parsedID
	source.MIMEType = mimeType.String
	if pageCount.Valid {
		value := int(pageCount.Int32)
		source.PageCount = &value
	}
	return source, nil
}

func scanJob(row pgx.Row) (domain.IngestJob, error) {
	var (
		id          string
		sourceID    string
		lastError   pgtype.Text
		lockedBy    pgtype.Text
		lockedUntil pgtype.Timestamptz
		job         domain.IngestJob
	)

	if err := row.Scan(
		&id,
		&sourceID,
		&job.Status,
		&job.Attempts,
		&lastError,
		&job.RunAfter,
		&lockedBy,
		&lockedUntil,
		&job.CreatedAt,
		&job.UpdatedAt,
	); err != nil {
		return domain.IngestJob{}, err
	}

	parsedID, err := uuid.Parse(id)
	if err != nil {
		return domain.IngestJob{}, err
	}
	parsedSourceID, err := uuid.Parse(sourceID)
	if err != nil {
		return domain.IngestJob{}, err
	}
	job.ID = parsedID
	job.SourceID = parsedSourceID
	if lastError.Valid {
		value := lastError.String
		job.LastError = &value
	}
	if lockedBy.Valid {
		value := lockedBy.String
		job.LockedBy = &value
	}
	if lockedUntil.Valid {
		value := lockedUntil.Time
		job.LockedUntil = &value
	}
	return job, nil
}

func claimIDsForSource(ctx context.Context, tx pgx.Tx, sourceID uuid.UUID) ([]string, error) {
	rows, err := tx.Query(ctx, `
		SELECT DISTINCT ce.claim_id::text
		FROM claim_evidence ce
		JOIN span s ON s.id = ce.span_id
		WHERE s.source_id = $1::uuid
	`, sourceID.String())
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	claimIDs := make([]string, 0)
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		claimIDs = append(claimIDs, id)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return claimIDs, nil
}

func nullableInt(value *int) any {
	if value == nil {
		return nil
	}
	return *value
}

func nullableString(value *string) any {
	if value == nil {
		return nil
	}
	return *value
}

func nullableTime(value *time.Time) any {
	if value == nil {
		return nil
	}
	return *value
}

func nullableUUID(value *uuid.UUID) any {
	if value == nil {
		return nil
	}
	return value.String()
}
