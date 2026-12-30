package claims

import (
	"context"
	"strings"
	"unicode"

	"wikimemory/internal/domain"
)

const fakeExtractorVersion = "fake-rules@0.1.0"

// FakeExtractor 用确定性规则从 Span 中切分句子，作为 LLM 抽取器的占位实现。
type FakeExtractor struct{}

// NewFakeExtractor 构造 Fake 抽取器。
func NewFakeExtractor() *FakeExtractor {
	return &FakeExtractor{}
}

// Version 返回抽取器版本。
func (e *FakeExtractor) Version() string {
	return fakeExtractorVersion
}

// Extract 按行、列表项和句子生成候选 Claim，并绑定对应 Span。
func (e *FakeExtractor) Extract(ctx context.Context, spans []domain.Span) ([]Candidate, error) {
	candidates := make([]Candidate, 0)

	for _, span := range spans {
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		if isCodeSpan(span.Text) {
			continue
		}

		for _, rawLine := range strings.Split(span.Text, "\n") {
			line := stripListMarker(rawLine)
			if line == "" {
				continue
			}
			for _, sentence := range splitSentences(line) {
				sentence = strings.TrimSpace(sentence)
				if !meaningful(sentence) {
					continue
				}
				candidates = append(candidates, Candidate{
					Text:       sentence,
					Confidence: 0.6,
					Evidence: []Evidence{{
						SpanID:      span.ID,
						Quote:       sentence,
						SupportType: "supports",
					}},
				})
			}
		}
	}

	return candidates, nil
}

func isCodeSpan(text string) bool {
	trimmed := strings.TrimLeft(text, " \t\r\n")
	return strings.HasPrefix(trimmed, "```") || strings.HasPrefix(trimmed, "~~~")
}

func stripListMarker(line string) string {
	line = strings.TrimSpace(line)
	if len(line) >= 2 && (line[0] == '-' || line[0] == '*' || line[0] == '+') && (line[1] == ' ' || line[1] == '\t') {
		return strings.TrimSpace(line[2:])
	}

	i := 0
	for i < len(line) && line[i] >= '0' && line[i] <= '9' {
		i++
	}
	if i > 0 && i+1 < len(line) && (line[i] == '.' || line[i] == ')') && (line[i+1] == ' ' || line[i+1] == '\t') {
		return strings.TrimSpace(line[i+2:])
	}
	return line
}

func splitSentences(line string) []string {
	runes := []rune(line)
	sentences := make([]string, 0)
	start := 0

	for i := 0; i < len(runes); i++ {
		r := runes[i]
		end := -1
		switch r {
		case '。', '！', '？', '!', '?':
			end = i + 1
		case '.':
			if i+1 == len(runes) || unicode.IsSpace(runes[i+1]) {
				end = i + 1
			}
		}
		if end < 0 {
			continue
		}
		segment := strings.TrimSpace(string(runes[start:end]))
		if segment != "" {
			sentences = append(sentences, segment)
		}
		start = end
	}

	if start < len(runes) {
		segment := strings.TrimSpace(string(runes[start:]))
		if segment != "" {
			sentences = append(sentences, segment)
		}
	}
	return sentences
}

func meaningful(text string) bool {
	count := 0
	for _, r := range text {
		if unicode.IsLetter(r) || unicode.IsDigit(r) {
			count++
			if count >= 2 {
				return true
			}
		}
	}
	return false
}
