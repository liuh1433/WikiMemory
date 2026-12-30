package claims

import (
	"testing"

	"github.com/google/uuid"

	"wikimemory/internal/domain"
)

func TestMaterializeValidatesEvidenceAndMergesClaims(t *testing.T) {
	spanID := uuid.New()
	span := domain.Span{ID: spanID, Text: "第一句。第二句。"}
	modelText := "第一句。"

	claimModels, evidence := Materialize(
		[]domain.Span{span},
		[]Candidate{
			{
				Text:       modelText,
				Confidence: 0.6,
				Evidence: []Evidence{
					{SpanID: spanID, Quote: modelText, SupportType: "supports"},
					{SpanID: uuid.New(), Quote: modelText, SupportType: "supports"},
				},
			},
			{
				Text:       "第一句。",
				Confidence: 0.7,
				Evidence:   []Evidence{{SpanID: spanID, Quote: "第一句。", SupportType: "supports"}},
			},
			{
				Text:     "缺少证据的 Claim",
				Evidence: []Evidence{{SpanID: spanID, Quote: "不存在的引用", SupportType: "supports"}},
			},
		},
		"fake-rules@test",
	)

	if len(claimModels) != 1 {
		t.Fatalf("len(claims) = %d, want 1", len(claimModels))
	}
	claim := claimModels[0]
	if claim.ID != domain.ClaimID(ContentHash(modelText)) {
		t.Fatalf("claim ID is not deterministic")
	}
	if claim.Status != domain.ClaimActive {
		t.Fatalf("claim.Status = %q", claim.Status)
	}
	if claim.Confidence != 0.7 {
		t.Fatalf("claim.Confidence = %v, want 0.7", claim.Confidence)
	}
	if claim.ExtractorVersion != "fake-rules@test" {
		t.Fatalf("claim.ExtractorVersion = %q", claim.ExtractorVersion)
	}
	if len(evidence) != 1 {
		t.Fatalf("len(evidence) = %d, want 1", len(evidence))
	}
	if evidence[0].Quote != modelText || evidence[0].SpanID != spanID {
		t.Fatalf("evidence = %#v", evidence[0])
	}
}

func TestMaterializeNeedsReviewForLowConfidence(t *testing.T) {
	spanID := uuid.New()
	span := domain.Span{ID: spanID, Text: "低置信度文本。"}

	claimModels, _ := Materialize(
		[]domain.Span{span},
		[]Candidate{{
			Text:       "低置信度文本。",
			Confidence: 0.2,
			Evidence:   []Evidence{{SpanID: spanID, Quote: "低置信度文本。", SupportType: "supports"}},
		}},
		"fake-rules@test",
	)

	if len(claimModels) != 1 {
		t.Fatalf("len(claims) = %d, want 1", len(claimModels))
	}
	if claimModels[0].Status != domain.ClaimNeedsReview {
		t.Fatalf("status = %q, want needs_review", claimModels[0].Status)
	}
}
