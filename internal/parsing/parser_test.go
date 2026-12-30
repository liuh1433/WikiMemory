package parsing

import (
	"errors"
	"strings"
	"testing"
)

func TestParseMarkdownSections(t *testing.T) {
	content := "# 标题\n\n第一段，包含中文。\n\n## 小节\n\n- 第一条\n- 第二条\n\n```go\nfmt.Println(\"x\")\n\nfmt.Println(\"y\")\n```\n"

	spans, err := Parse("notes.md", []byte(content))
	if err != nil {
		t.Fatalf("Parse() error = %v", err)
	}
	if len(spans) != 3 {
		t.Fatalf("len(spans) = %d, want 3", len(spans))
	}

	checks := []struct {
		text    string
		section string
	}{
		{text: "第一段，包含中文。", section: "标题"},
		{text: "- 第一条\n- 第二条", section: "标题 > 小节"},
		{text: "```go\nfmt.Println(\"x\")\n\nfmt.Println(\"y\")\n```", section: "标题 > 小节"},
	}
	for i, check := range checks {
		if spans[i].Ordinal != i {
			t.Fatalf("spans[%d].Ordinal = %d, want %d", i, spans[i].Ordinal, i)
		}
		if spans[i].Text != check.text {
			t.Fatalf("spans[%d].Text = %q, want %q", i, spans[i].Text, check.text)
		}
		if spans[i].SectionPath == nil || *spans[i].SectionPath != check.section {
			t.Fatalf("spans[%d].SectionPath = %v, want %q", i, spans[i].SectionPath, check.section)
		}
		if spans[i].Checksum == "" {
			t.Fatalf("spans[%d].Checksum is empty", i)
		}
	}

	assertOffsets(t, content, spans)
}

func TestParsePlainTextCRLF(t *testing.T) {
	content := "第一段\r\n第一段续行\r\n\r\n第二段\r\n"

	spans, err := Parse("notes.txt", []byte(content))
	if err != nil {
		t.Fatalf("Parse() error = %v", err)
	}
	if len(spans) != 2 {
		t.Fatalf("len(spans) = %d, want 2", len(spans))
	}
	if spans[0].Text != "第一段\r\n第一段续行" {
		t.Fatalf("spans[0].Text = %q", spans[0].Text)
	}
	if spans[1].Text != "第二段" {
		t.Fatalf("spans[1].Text = %q", spans[1].Text)
	}
	if spans[0].SectionPath != nil {
		t.Fatalf("plain text SectionPath = %v, want nil", spans[0].SectionPath)
	}

	assertOffsets(t, content, spans)
}

func TestParseRejectsUnsupportedAndEmpty(t *testing.T) {
	tests := []struct {
		name     string
		filename string
		content  string
		wantErr  error
	}{
		{name: "unsupported", filename: "notes.pdf", content: "hello", wantErr: ErrUnsupportedFileType},
		{name: "empty", filename: "notes.md", content: " \n\r\n", wantErr: ErrEmptyContent},
		{name: "headings only", filename: "notes.md", content: "# 标题\n\n## 小节\n", wantErr: ErrNoSpans},
		{name: "invalid utf8", filename: "notes.txt", content: string([]byte{0xff, 0xfe}), wantErr: ErrInvalidUTF8},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			_, err := Parse(test.filename, []byte(test.content))
			if !errors.Is(err, test.wantErr) {
				t.Fatalf("Parse() error = %v, want %v", err, test.wantErr)
			}
		})
	}
}

func TestParseDoesNotTreatHashtagAsHeading(t *testing.T) {
	content := "#tag 不是标题\n\n正文\n"
	spans, err := Parse("notes.md", []byte(content))
	if err != nil {
		t.Fatalf("Parse() error = %v", err)
	}
	if len(spans) != 2 {
		t.Fatalf("len(spans) = %d, want 2", len(spans))
	}
	if spans[0].Text != "#tag 不是标题" {
		t.Fatalf("spans[0].Text = %q", spans[0].Text)
	}
	if spans[0].SectionPath != nil {
		t.Fatalf("SectionPath = %v, want nil", spans[0].SectionPath)
	}
}

func assertOffsets(t *testing.T, content string, spans []Span) {
	t.Helper()
	runes := []rune(content)
	for i, span := range spans {
		if span.CharStart < 0 || span.CharEnd < span.CharStart || span.CharEnd > len(runes) {
			t.Fatalf("spans[%d] offsets = [%d,%d), content length %d", i, span.CharStart, span.CharEnd, len(runes))
		}
		got := string(runes[span.CharStart:span.CharEnd])
		if got != span.Text {
			t.Fatalf("spans[%d] rune slice = %q, text = %q", i, got, span.Text)
		}
		if strings.TrimSpace(span.Text) != span.Text {
			t.Fatalf("spans[%d] text is not trimmed: %q", i, span.Text)
		}
	}
}
