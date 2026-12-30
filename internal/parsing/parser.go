package parsing

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"path"
	"strings"
	"unicode/utf8"
)

var (
	ErrUnsupportedFileType = errors.New("不支持的文件类型")
	ErrEmptyContent        = errors.New("文档没有内容")
	ErrInvalidUTF8         = errors.New("文档不是有效的 UTF-8 文本")
	ErrNoSpans             = errors.New("文档没有可用证据段落")
)

// Span 是解析得到的证据块。CharStart 与 CharEnd 是原文中的 Unicode
// 码点偏移，区间为左闭右开。
type Span struct {
	Ordinal     int
	Page        *int
	SectionPath *string
	CharStart   int
	CharEnd     int
	Text        string
	Checksum    string
}

// Extension 返回规范化后的文件扩展名。
func Extension(filename string) string {
	filename = strings.ReplaceAll(filename, "\\", "/")
	return strings.ToLower(path.Ext(filename))
}

// IsSupported 表示当前解析器是否支持该文件。
func IsSupported(filename string) bool {
	switch Extension(filename) {
	case ".md", ".markdown", ".txt":
		return true
	default:
		return false
	}
}

// Parse 将 Markdown 或纯文本文档切分为证据块。
func Parse(filename string, content []byte) ([]Span, error) {
	if len(bytes.TrimSpace(content)) == 0 {
		return nil, ErrEmptyContent
	}
	if !utf8.Valid(content) {
		return nil, ErrInvalidUTF8
	}

	var spans []Span

	switch Extension(filename) {
	case ".md", ".markdown":
		spans = parseBlocks(string(content), true)
	case ".txt":
		spans = parseBlocks(string(content), false)
	default:
		return nil, ErrUnsupportedFileType
	}

	if len(spans) == 0 {
		return nil, ErrNoSpans
	}
	return spans, nil
}

type line struct {
	start int
	end   int
	text  string
}

type heading struct {
	level int
	title string
}

func parseBlocks(content string, markdown bool) []Span {
	lines := splitLines(content)
	spans := make([]Span, 0)

	var (
		headings     []heading
		paraStart    = -1
		paraEnd      = -1
		paraSection  *string
		inFence      bool
		fenceStart   = -1
		fenceEnd     = -1
		fenceMarker  string
		fenceSection *string
	)

	currentSection := func() *string {
		if len(headings) == 0 {
			return nil
		}
		titles := make([]string, 0, len(headings))
		for _, h := range headings {
			titles = append(titles, h.title)
		}
		value := strings.Join(titles, " > ")
		return &value
	}

	flushParagraph := func() {
		if paraStart < 0 {
			return
		}
		spans = appendBlock(spans, content, paraStart, paraEnd, paraSection)
		paraStart = -1
		paraEnd = -1
		paraSection = nil
	}

	for _, current := range lines {
		if markdown && inFence {
			fenceEnd = current.end
			if isFenceLine(current.text, fenceMarker) {
				spans = appendBlock(spans, content, fenceStart, fenceEnd, fenceSection)
				inFence = false
				fenceStart = -1
				fenceEnd = -1
				fenceMarker = ""
				fenceSection = nil
			}
			continue
		}

		if markdown {
			if marker, ok := fenceStartForLine(current.text); ok {
				flushParagraph()
				inFence = true
				fenceStart = current.start
				fenceEnd = current.end
				fenceMarker = marker
				fenceSection = currentSection()
				continue
			}

			if level, title, ok := markdownHeading(current.text); ok {
				flushParagraph()
				for len(headings) > 0 && headings[len(headings)-1].level >= level {
					headings = headings[:len(headings)-1]
				}
				headings = append(headings, heading{level: level, title: title})
				continue
			}
		}

		if strings.TrimSpace(current.text) == "" {
			flushParagraph()
			continue
		}

		if paraStart < 0 {
			paraStart = current.start
			paraSection = currentSection()
		}
		paraEnd = current.end
	}

	if inFence {
		spans = appendBlock(spans, content, fenceStart, fenceEnd, fenceSection)
	} else {
		flushParagraph()
	}

	return spans
}

func appendBlock(spans []Span, content string, start, end int, sectionPath *string) []Span {
	if start < 0 || end <= start {
		return spans
	}
	raw := content[start:end]
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return spans
	}

	offset := strings.Index(raw, trimmed)
	if offset < 0 {
		return spans
	}
	trimmedStart := start + offset
	charStart := utf8.RuneCountInString(content[:trimmedStart])
	charEnd := charStart + utf8.RuneCountInString(trimmed)

	checksum := sha256.Sum256([]byte(trimmed))
	spans = append(spans, Span{
		Ordinal:     len(spans),
		SectionPath: sectionPath,
		CharStart:   charStart,
		CharEnd:     charEnd,
		Text:        trimmed,
		Checksum:    hex.EncodeToString(checksum[:]),
	})
	return spans
}

func splitLines(content string) []line {
	lines := make([]line, 0)
	for i := 0; i <= len(content); {
		j := i
		for j < len(content) && content[j] != '\n' {
			j++
		}
		end := j
		if end > i && content[end-1] == '\r' {
			end--
		}
		lines = append(lines, line{start: i, end: end, text: content[i:end]})
		if j == len(content) {
			break
		}
		i = j + 1
	}
	return lines
}

func markdownHeading(raw string) (int, string, bool) {
	trimmed := strings.TrimLeft(raw, " \t")
	if len(raw)-len(trimmed) > 3 || trimmed == "" || trimmed[0] != '#' {
		return 0, "", false
	}

	level := 0
	for level < len(trimmed) && trimmed[level] == '#' {
		level++
	}
	if level == 0 || level > 6 || level == len(trimmed) {
		return 0, "", false
	}
	if trimmed[level] != ' ' && trimmed[level] != '\t' {
		return 0, "", false
	}

	title := strings.TrimSpace(trimmed[level:])
	title = strings.TrimSpace(strings.TrimRight(title, "#"))
	if title == "" {
		return 0, "", false
	}
	return level, title, true
}

func fenceStartForLine(raw string) (string, bool) {
	trimmed := strings.TrimLeft(raw, " \t")
	switch {
	case strings.HasPrefix(trimmed, "```"):
		return "```", true
	case strings.HasPrefix(trimmed, "~~~"):
		return "~~~", true
	default:
		return "", false
	}
}

func isFenceLine(raw, marker string) bool {
	if marker == "" {
		return false
	}
	trimmed := strings.TrimLeft(raw, " \t")
	return strings.HasPrefix(trimmed, marker)
}
