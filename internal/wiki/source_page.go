package wiki

import (
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/google/uuid"

	"wikimemory/internal/domain"
)

// BuildSourcePage 生成来源摘要页及其 Claim 引用关系。
func BuildSourcePage(
	source domain.Source,
	spans []domain.Span,
	claims []domain.Claim,
	evidence []domain.ClaimEvidence,
) (domain.Page, []domain.PageClaim) {
	pageID := domain.SourcePageID(source.ID)
	sourceID := source.ID
	page := domain.Page{
		ID:              pageID,
		Path:            fmt.Sprintf("sources/%s.md", source.ID),
		Type:            domain.PageTypeSource,
		Title:           "来源：" + source.Filename,
		Status:          domain.PageStatusPublished,
		ReviewState:     domain.PageReviewAuto,
		SourceID:        &sourceID,
		CurrentRevision: 1,
	}

	spanOrdinal := make(map[uuid.UUID]int, len(spans))
	for _, span := range spans {
		spanOrdinal[span.ID] = span.Ordinal
	}
	evidenceByClaim := make(map[uuid.UUID][]domain.ClaimEvidence)
	for _, item := range evidence {
		evidenceByClaim[item.ClaimID] = append(evidenceByClaim[item.ClaimID], item)
	}

	var content strings.Builder
	fmt.Fprintf(&content, "# 来源：%s\n\n", source.Filename)
	content.WriteString("本页由 WikiMemory 根据原始文档自动编译。\n\n")
	content.WriteString("## 元数据\n\n")
	fmt.Fprintf(&content, "- 来源 ID：`%s`\n", source.ID)
	fmt.Fprintf(&content, "- 文件名：%s\n", source.Filename)
	fmt.Fprintf(&content, "- 内容哈希：`%s`\n", source.ContentHash)
	fmt.Fprintf(&content, "- 字节数：%d\n", source.ByteSize)
	fmt.Fprintf(&content, "- 上传时间：%s\n", source.CreatedAt.Format(time.RFC3339))
	fmt.Fprintf(&content, "- 证据块：%d\n", len(spans))
	fmt.Fprintf(&content, "- Claim：%d\n\n", len(claims))

	content.WriteString("## Claims\n\n")
	if len(claims) == 0 {
		content.WriteString("当前来源没有抽取到 Claim。\n")
	}

	pageClaims := make([]domain.PageClaim, 0, len(claims))
	for i, claim := range claims {
		fmt.Fprintf(&content, "%d. %s [claim:%s]\n", i+1, claim.Text, claim.ID)

		items := evidenceByClaim[claim.ID]
		sort.Slice(items, func(a, b int) bool {
			left := spanOrdinal[items[a].SpanID]
			right := spanOrdinal[items[b].SpanID]
			if left == right {
				return items[a].Quote < items[b].Quote
			}
			return left < right
		})
		for _, item := range items {
			quote := strings.Join(strings.Fields(item.Quote), " ")
			fmt.Fprintf(&content, "   - 证据：span %d [span:%s]「%s」\n", spanOrdinal[item.SpanID], item.SpanID, quote)
		}
		content.WriteString("\n")

		pageClaims = append(pageClaims, domain.PageClaim{
			PageID:    pageID,
			ClaimID:   claim.ID,
			Section:   "claims",
			SortOrder: i,
		})
	}

	page.Content = content.String()
	return page, pageClaims
}
