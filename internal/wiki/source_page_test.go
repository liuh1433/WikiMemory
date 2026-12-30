package wiki

import (
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"wikimemory/internal/domain"
)

func TestBuildSourcePage(t *testing.T) {
	sourceID := uuid.New()
	spanA := domain.Span{ID: uuid.New(), SourceID: sourceID, Ordinal: 0, Text: "第一句。"}
	spanB := domain.Span{ID: uuid.New(), SourceID: sourceID, Ordinal: 1, Text: "第二句。"}
	claimA := domain.Claim{ID: uuid.New(), Text: "第一句。"}
	claimB := domain.Claim{ID: uuid.New(), Text: "第二句。"}
	evidence := []domain.ClaimEvidence{
		{ClaimID: claimA.ID, SpanID: spanB.ID, Quote: "第二句。"},
		{ClaimID: claimA.ID, SpanID: spanA.ID, Quote: "第一句。"},
		{ClaimID: claimB.ID, SpanID: spanB.ID, Quote: "第二句。"},
	}

	page, pageClaims := BuildSourcePage(
		domain.Source{
			ID:          sourceID,
			Filename:    "notes.md",
			ContentHash: "hash",
			ByteSize:    12,
			CreatedAt:   time.Date(2026, 12, 30, 4, 0, 0, 0, time.UTC),
		},
		[]domain.Span{spanA, spanB},
		[]domain.Claim{claimA, claimB},
		evidence,
	)

	if page.ID != domain.SourcePageID(sourceID) {
		t.Fatalf("page ID = %v, want %v", page.ID, domain.SourcePageID(sourceID))
	}
	if page.Path != "sources/"+sourceID.String()+".md" {
		t.Fatalf("page path = %q", page.Path)
	}
	if page.Type != domain.PageTypeSource {
		t.Fatalf("page type = %q", page.Type)
	}
	if page.SourceID == nil || *page.SourceID != sourceID {
		t.Fatalf("page SourceID = %v", page.SourceID)
	}
	if !strings.Contains(page.Content, "## Claims") || !strings.Contains(page.Content, "第一句。") {
		t.Fatalf("page content is missing expected sections:\n%s", page.Content)
	}
	// claimA 的证据按 span 序号排序，因此第一句应出现在第二句之前。
	firstIndex := strings.Index(page.Content, "第一句。")
	secondIndex := strings.Index(page.Content, "第二句。")
	if firstIndex < 0 || secondIndex < 0 || firstIndex > secondIndex {
		t.Fatalf("claim/evidence order is unexpected")
	}
	if len(pageClaims) != 2 {
		t.Fatalf("len(pageClaims) = %d, want 2", len(pageClaims))
	}
	if pageClaims[0].ClaimID != claimA.ID || pageClaims[0].SortOrder != 0 {
		t.Fatalf("pageClaims[0] = %#v", pageClaims[0])
	}
}

func TestBuildSourcePageWithoutClaims(t *testing.T) {
	sourceID := uuid.New()
	page, pageClaims := BuildSourcePage(domain.Source{ID: sourceID, Filename: "empty.md"}, nil, nil, nil)
	if len(pageClaims) != 0 {
		t.Fatalf("len(pageClaims) = %d, want 0", len(pageClaims))
	}
	if !strings.Contains(page.Content, "没有抽取到 Claim") {
		t.Fatalf("page content = %q", page.Content)
	}
}
