package ingest

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/google/uuid"

	"wikimemory/internal/domain"
)

func TestProcessorParseSource(t *testing.T) {
	dataDir := t.TempDir()
	rawDir := filepath.Join(dataDir, "raw")
	if err := os.MkdirAll(rawDir, 0o755); err != nil {
		t.Fatalf("MkdirAll: %v", err)
	}
	if err := os.WriteFile(filepath.Join(rawDir, "demo.md"), []byte("# 标题\n\n正文\n"), 0o600); err != nil {
		t.Fatalf("WriteFile: %v", err)
	}

	processor := NewProcessor(newFakeRepository(), dataDir, "test-worker", 0, 0, nil)
	spans, err := processor.parseSource(domain.Source{
		ID:          uuid.New(),
		Filename:    "demo.md",
		StoragePath: "raw/demo.md",
	})
	if err != nil {
		t.Fatalf("parseSource() error = %v", err)
	}
	if len(spans) != 1 {
		t.Fatalf("len(spans) = %d, want 1", len(spans))
	}
	if spans[0].Text != "正文" {
		t.Fatalf("Text = %q", spans[0].Text)
	}
	if spans[0].SourceID == uuid.Nil {
		t.Fatal("SourceID is empty")
	}
}

func TestProcessorRejectsUnsafePathAndMissingFile(t *testing.T) {
	processor := NewProcessor(newFakeRepository(), t.TempDir(), "test-worker", 0, 0, nil)

	if _, err := processor.parseSource(domain.Source{Filename: "demo.md", StoragePath: "../secret.md"}); err == nil {
		t.Fatal("parseSource() accepted traversal path")
	} else if !strings.Contains(err.Error(), "存储路径无效") {
		t.Fatalf("unexpected traversal error: %v", err)
	}

	_, err := processor.parseSource(domain.Source{Filename: "demo.md", StoragePath: "raw/missing.md"})
	if err == nil || err.Error() != "来源文件不存在" {
		t.Fatalf("missing file error = %v", err)
	}
}
