package postgres

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"wikimemory/internal/domain"
)

const claimDetailColumns = `
	c.id::text, c.content_hash, c.text, c.status, c.confidence,
	c.valid_from, c.valid_to, c.scope, c.extractor_version, c.created_at, c.updated_at,
	ce.id::text, ce.claim_id::text, ce.span_id::text, ce.quote, ce.support_type, ce.extractor_version, ce.created_at,
	s.source_id::text, src.filename, s.ordinal, s.page, s.section_path, s.char_start, s.char_end, s.text
`

// ListSourceSummaries 返回带 Count 与最近任务信息的来源列表。
func (s *Store) ListSourceSummaries(ctx context.Context) ([]domain.SourceSummary, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT
			s.id::text, s.content_hash, s.filename, s.mime_type, s.storage_path,
			s.byte_size, s.page_count, s.parse_status, s.created_at, s.updated_at,
			(SELECT count(*) FROM span sp WHERE sp.source_id = s.id),
			(SELECT count(DISTINCT ce.claim_id)
			 FROM claim_evidence ce
			 JOIN span sp ON sp.id = ce.span_id
			 WHERE sp.source_id = s.id),
			p.id::text, p.path, p.title,
			j.id::text, j.status, j.attempts, j.last_error
		FROM source s
		LEFT JOIN page p ON p.source_id = s.id AND p.type = 'source'
		LEFT JOIN LATERAL (
			SELECT id, status, attempts, last_error
			FROM ingest_job
			WHERE source_id = s.id
			ORDER BY created_at DESC
			LIMIT 1
		) j ON true
		ORDER BY s.created_at DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	summaries := make([]domain.SourceSummary, 0)
	for rows.Next() {
		var (
			id           string
			mimeType     pgtype.Text
			pageCount    pgtype.Int4
			source       domain.Source
			spanCount    int64
			claimCount   int64
			pageID       pgtype.Text
			pagePath     pgtype.Text
			pageTitle    pgtype.Text
			jobID        pgtype.Text
			jobStatus    pgtype.Text
			jobAttempts  pgtype.Int4
			jobLastError pgtype.Text
		)

		if err := rows.Scan(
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
			&spanCount,
			&claimCount,
			&pageID,
			&pagePath,
			&pageTitle,
			&jobID,
			&jobStatus,
			&jobAttempts,
			&jobLastError,
		); err != nil {
			return nil, err
		}

		parsedID, err := uuid.Parse(id)
		if err != nil {
			return nil, err
		}
		source.ID = parsedID
		source.MIMEType = mimeType.String
		if pageCount.Valid {
			value := int(pageCount.Int32)
			source.PageCount = &value
		}

		summary := domain.SourceSummary{
			Source:     source,
			SpanCount:  int(spanCount),
			ClaimCount: int(claimCount),
		}
		if pageID.Valid {
			parsedPageID, err := uuid.Parse(pageID.String)
			if err != nil {
				return nil, err
			}
			summary.SummaryPage = &domain.PageRef{
				ID:    parsedPageID,
				Path:  pagePath.String,
				Title: pageTitle.String,
			}
		}
		if jobID.Valid {
			parsedJobID, err := uuid.Parse(jobID.String)
			if err != nil {
				return nil, err
			}
			latest := &domain.JobRef{
				ID:       parsedJobID,
				Status:   jobStatus.String,
				Attempts: int(jobAttempts.Int32),
			}
			if jobLastError.Valid {
				value := jobLastError.String
				latest.LastError = &value
			}
			summary.LatestJob = latest
		}

		summaries = append(summaries, summary)
	}
	return summaries, rows.Err()
}

// ListPages 返回页面摘要列表，可按来源过滤。
func (s *Store) ListPages(ctx context.Context, sourceID *uuid.UUID) ([]domain.PageSummary, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT
			p.id::text, p.path, p.type, p.title, p.status, p.review_state,
			p.source_id::text, p.current_revision, p.created_at, p.updated_at,
			(SELECT count(*) FROM page_claim pc WHERE pc.page_id = p.id)
		FROM page p
		WHERE ($1::uuid IS NULL OR p.source_id = $1::uuid)
		ORDER BY p.updated_at DESC, p.created_at DESC
	`, nullableUUID(sourceID))
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	pages := make([]domain.PageSummary, 0)
	for rows.Next() {
		var (
			id           string
			sourceIDText pgtype.Text
			claimCount   int64
			page         domain.PageSummary
		)

		if err := rows.Scan(
			&id,
			&page.Path,
			&page.Type,
			&page.Title,
			&page.Status,
			&page.ReviewState,
			&sourceIDText,
			&page.CurrentRevision,
			&page.CreatedAt,
			&page.UpdatedAt,
			&claimCount,
		); err != nil {
			return nil, err
		}

		parsedID, err := uuid.Parse(id)
		if err != nil {
			return nil, err
		}
		page.ID = parsedID
		if sourceIDText.Valid {
			parsedSourceID, err := uuid.Parse(sourceIDText.String)
			if err != nil {
				return nil, err
			}
			page.SourceID = &parsedSourceID
		}
		page.ClaimCount = int(claimCount)
		pages = append(pages, page)
	}
	return pages, rows.Err()
}

// GetPageDetail 返回页面正文、引用的 Claim 与证据。
func (s *Store) GetPageDetail(ctx context.Context, id uuid.UUID) (domain.PageDetail, error) {
	page, err := s.getPage(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.PageDetail{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.PageDetail{}, err
	}

	claims, err := s.readClaimDetails(ctx, `
		SELECT `+claimDetailColumns+`
		FROM page_claim pc
		JOIN claim c ON c.id = pc.claim_id
		JOIN claim_evidence ce ON ce.claim_id = c.id
		JOIN span s ON s.id = ce.span_id
		JOIN source src ON src.id = s.source_id
		WHERE pc.page_id = $1::uuid
		  AND ($2::uuid IS NULL OR s.source_id = $2::uuid)
		ORDER BY pc.sort_order, s.ordinal, ce.id
	`, id.String(), nullableUUID(page.SourceID))
	if err != nil {
		return domain.PageDetail{}, err
	}

	return domain.PageDetail{Page: page, Claims: claims}, nil
}

// GetClaimDetail 返回 Claim 及其全部证据。
func (s *Store) GetClaimDetail(ctx context.Context, id uuid.UUID) (domain.ClaimDetail, error) {
	claim, err := s.getClaim(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.ClaimDetail{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.ClaimDetail{}, err
	}

	details, err := s.readClaimDetails(ctx, `
		SELECT `+claimDetailColumns+`
		FROM claim c
		JOIN claim_evidence ce ON ce.claim_id = c.id
		JOIN span s ON s.id = ce.span_id
		JOIN source src ON src.id = s.source_id
		WHERE c.id = $1::uuid
		ORDER BY s.ordinal, ce.id
	`, id.String())
	if err != nil {
		return domain.ClaimDetail{}, err
	}
	if len(details) == 0 {
		return domain.ClaimDetail{Claim: claim, Evidence: make([]domain.EvidenceDetail, 0)}, nil
	}
	details[0].Claim = claim
	return details[0], nil
}

func (s *Store) getPage(ctx context.Context, id uuid.UUID) (domain.Page, error) {
	var (
		page       domain.Page
		sourceID   pgtype.Text
		pageIDText string
	)

	err := s.pool.QueryRow(ctx, `
		SELECT id::text, path, type, title, content, status, review_state,
			source_id::text, current_revision, created_at, updated_at
		FROM page
		WHERE id = $1::uuid
	`, id.String()).Scan(
		&pageIDText,
		&page.Path,
		&page.Type,
		&page.Title,
		&page.Content,
		&page.Status,
		&page.ReviewState,
		&sourceID,
		&page.CurrentRevision,
		&page.CreatedAt,
		&page.UpdatedAt,
	)
	if err != nil {
		return domain.Page{}, err
	}
	parsedID, err := uuid.Parse(pageIDText)
	if err != nil {
		return domain.Page{}, err
	}
	page.ID = parsedID
	if sourceID.Valid {
		parsedSourceID, err := uuid.Parse(sourceID.String)
		if err != nil {
			return domain.Page{}, err
		}
		page.SourceID = &parsedSourceID
	}
	return page, nil
}

func (s *Store) getClaim(ctx context.Context, id uuid.UUID) (domain.Claim, error) {
	var (
		claim       domain.Claim
		validFrom   pgtype.Timestamptz
		validTo     pgtype.Timestamptz
		scope       pgtype.Text
		claimIDText string
	)

	err := s.pool.QueryRow(ctx, `
		SELECT id::text, content_hash, text, status, confidence,
			valid_from, valid_to, scope, extractor_version, created_at, updated_at
		FROM claim
		WHERE id = $1::uuid
	`, id.String()).Scan(
		&claimIDText,
		&claim.ContentHash,
		&claim.Text,
		&claim.Status,
		&claim.Confidence,
		&validFrom,
		&validTo,
		&scope,
		&claim.ExtractorVersion,
		&claim.CreatedAt,
		&claim.UpdatedAt,
	)
	if err != nil {
		return domain.Claim{}, err
	}
	parsedID, err := uuid.Parse(claimIDText)
	if err != nil {
		return domain.Claim{}, err
	}
	claim.ID = parsedID
	if validFrom.Valid {
		value := validFrom.Time
		claim.ValidFrom = &value
	}
	if validTo.Valid {
		value := validTo.Time
		claim.ValidTo = &value
	}
	if scope.Valid {
		value := scope.String
		claim.Scope = &value
	}
	return claim, nil
}

func (s *Store) readClaimDetails(ctx context.Context, query string, args ...any) ([]domain.ClaimDetail, error) {
	rows, err := s.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	details := make([]domain.ClaimDetail, 0)
	indexByClaimID := make(map[string]int)

	for rows.Next() {
		var (
			claimID           string
			contentHash       string
			text              string
			status            string
			confidence        float64
			validFrom         pgtype.Timestamptz
			validTo           pgtype.Timestamptz
			scope             pgtype.Text
			extractorVersion  string
			claimCreatedAt    time.Time
			claimUpdatedAt    time.Time
			evidenceID        string
			evidenceClaimID   string
			evidenceSpanID    string
			quote             string
			supportType       string
			evidenceVersion   string
			evidenceCreatedAt time.Time
			sourceID          string
			sourceFilename    string
			spanOrdinal       int
			spanPage          pgtype.Int4
			spanSectionPath   pgtype.Text
			spanCharStart     int
			spanCharEnd       int
			spanText          string
		)

		if err := rows.Scan(
			&claimID,
			&contentHash,
			&text,
			&status,
			&confidence,
			&validFrom,
			&validTo,
			&scope,
			&extractorVersion,
			&claimCreatedAt,
			&claimUpdatedAt,
			&evidenceID,
			&evidenceClaimID,
			&evidenceSpanID,
			&quote,
			&supportType,
			&evidenceVersion,
			&evidenceCreatedAt,
			&sourceID,
			&sourceFilename,
			&spanOrdinal,
			&spanPage,
			&spanSectionPath,
			&spanCharStart,
			&spanCharEnd,
			&spanText,
		); err != nil {
			return nil, err
		}

		index, exists := indexByClaimID[claimID]
		if !exists {
			parsedClaimID, err := uuid.Parse(claimID)
			if err != nil {
				return nil, err
			}
			claim := domain.Claim{
				ID:               parsedClaimID,
				ContentHash:      contentHash,
				Text:             text,
				Status:           status,
				Confidence:       confidence,
				ExtractorVersion: extractorVersion,
				CreatedAt:        claimCreatedAt,
				UpdatedAt:        claimUpdatedAt,
			}
			if validFrom.Valid {
				value := validFrom.Time
				claim.ValidFrom = &value
			}
			if validTo.Valid {
				value := validTo.Time
				claim.ValidTo = &value
			}
			if scope.Valid {
				value := scope.String
				claim.Scope = &value
			}
			index = len(details)
			details = append(details, domain.ClaimDetail{
				Claim:    claim,
				Evidence: make([]domain.EvidenceDetail, 0),
			})
			indexByClaimID[claimID] = index
		}

		parsedEvidenceID, err := uuid.Parse(evidenceID)
		if err != nil {
			return nil, err
		}
		parsedEvidenceClaimID, err := uuid.Parse(evidenceClaimID)
		if err != nil {
			return nil, err
		}
		parsedEvidenceSpanID, err := uuid.Parse(evidenceSpanID)
		if err != nil {
			return nil, err
		}
		parsedSourceID, err := uuid.Parse(sourceID)
		if err != nil {
			return nil, err
		}

		evidenceDetail := domain.EvidenceDetail{
			ClaimEvidence: domain.ClaimEvidence{
				ID:               parsedEvidenceID,
				ClaimID:          parsedEvidenceClaimID,
				SpanID:           parsedEvidenceSpanID,
				Quote:            quote,
				SupportType:      supportType,
				ExtractorVersion: evidenceVersion,
				CreatedAt:        evidenceCreatedAt,
			},
			SourceID:       parsedSourceID,
			SourceFilename: sourceFilename,
			SpanOrdinal:    spanOrdinal,
			SpanCharStart:  spanCharStart,
			SpanCharEnd:    spanCharEnd,
			SpanText:       spanText,
		}
		if spanPage.Valid {
			value := int(spanPage.Int32)
			evidenceDetail.SpanPage = &value
		}
		if spanSectionPath.Valid {
			value := spanSectionPath.String
			evidenceDetail.SpanSectionPath = &value
		}
		details[index].Evidence = append(details[index].Evidence, evidenceDetail)
	}
	return details, rows.Err()
}
