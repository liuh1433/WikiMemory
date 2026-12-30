package claims

import (
	"context"
	"testing"

	"github.com/google/uuid"

	"wikimemory/internal/domain"
)

func TestFakeExtractorSplitsLinesAndSentences(t *testing.T) {
	first := uuid.New()
	second := uuid.New()
	spans := []domain.Span{
		{ID: first, Text: "第一句。第二句！"},
		{ID: second, Text: "- 第三条\n1. 第四条"},
	}

	candidates, err := NewFakeExtractor().Extract(context.Background(), spans)
	if err != nil {
		t.Fatalf("Extract() error = %v", err)
	}
	if len(candidates) != 4 {
		t.Fatalf("len(candidates) = %d, want 4", len(candidates))
	}

	wantTexts := []string{"第一句。", "第二句！", "第三条", "第四条"}
	for i, want := range wantTexts {
		if candidates[i].Text != want {
			t.Fatalf("candidates[%d].Text = %q, want %q", i, candidates[i].Text, want)
		}
		if len(candidates[i].Evidence) != 1 {
			t.Fatalf("candidates[%d].Evidence len = %d, want 1", i, len(candidates[i].Evidence))
		}
		if !containsEvidence(candidates[i].Evidence, want) {
			t.Fatalf("candidates[%d] does not bind quote %q", i, want)
		}
	}
}

func TestFakeExtractorSkipsCodeAndDoesNotSplitDecimal(t *testing.T) {
	first := uuid.New()
	second := uuid.New()
	spans := []domain.Span{
		{ID: first, Text: "```go\nfmt.Println(\"x\")\n```"},
		{ID: second, Text: "版本 3.14 发布。"},
	}

	candidates, err := NewFakeExtractor().Extract(context.Background(), spans)
	if err != nil {
		t.Fatalf("Extract() error = %v", err)
	}
	if len(candidates) != 1 {
		t.Fatalf("len(candidates) = %d, want 1", len(candidates))
	}
	if candidates[0].Text != "版本 3.14 发布。" {
		t.Fatalf("Text = %q", candidates[0].Text)
	}
	if len(candidates[0].Evidence) != 1 || candidates[0].Evidence[0].SpanID != second {
		t.Fatalf("Evidence = %#v", candidates[0].Evidence)
	}
}

func containsEvidence(evidence []Evidence, quote string) bool {
	for _, item := range evidence {
		if item.Quote == quote && item.SpanID != uuid.Nil {
			return true
		}
	}
	return false
}
