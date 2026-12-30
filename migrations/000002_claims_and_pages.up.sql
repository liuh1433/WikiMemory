CREATE TABLE claim (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    content_hash TEXT NOT NULL UNIQUE,
    text TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'superseded', 'contested', 'deprecated', 'needs_review', 'rejected')),
    confidence DOUBLE PRECISION NOT NULL DEFAULT 0.5
        CHECK (confidence >= 0 AND confidence <= 1),
    valid_from TIMESTAMPTZ,
    valid_to TIMESTAMPTZ,
    scope TEXT,
    extractor_version TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX claim_status_idx ON claim (status);

CREATE TABLE claim_evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    claim_id UUID NOT NULL REFERENCES claim(id) ON DELETE CASCADE,
    span_id UUID NOT NULL REFERENCES span(id) ON DELETE CASCADE,
    quote TEXT NOT NULL,
    support_type TEXT NOT NULL DEFAULT 'supports'
        CHECK (support_type IN ('supports', 'contradicts', 'qualifies')),
    extractor_version TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (claim_id, span_id, quote)
);

CREATE INDEX claim_evidence_claim_id_idx ON claim_evidence (claim_id);
CREATE INDEX claim_evidence_span_id_idx ON claim_evidence (span_id);

CREATE TABLE page (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    path TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL
        CHECK (type IN ('source', 'concept', 'entity', 'topic', 'index')),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'published'
        CHECK (status IN ('draft', 'published', 'stale')),
    review_state TEXT NOT NULL DEFAULT 'auto'
        CHECK (review_state IN ('auto', 'needs_review', 'approved', 'rejected')),
    source_id UUID REFERENCES source(id) ON DELETE CASCADE,
    current_revision INTEGER NOT NULL DEFAULT 1 CHECK (current_revision > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX page_source_id_idx ON page (source_id);
CREATE UNIQUE INDEX page_source_summary_idx ON page (source_id) WHERE type = 'source';

CREATE TABLE page_claim (
    page_id UUID NOT NULL REFERENCES page(id) ON DELETE CASCADE,
    claim_id UUID NOT NULL REFERENCES claim(id) ON DELETE CASCADE,
    section TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (page_id, claim_id)
);

CREATE INDEX page_claim_claim_id_idx ON page_claim (claim_id);
