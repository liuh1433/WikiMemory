package claims

import (
	"crypto/sha256"
	"encoding/hex"
	"strings"

	"github.com/google/uuid"

	"wikimemory/internal/domain"
)

// NormalizeText 折叠空白，用于 Claim 文本与内容哈希。
func NormalizeText(text string) string {
	return strings.Join(strings.Fields(text), " ")
}

// ContentHash 返回规范化 Claim 文本的 SHA-256。
func ContentHash(text string) string {
	sum := sha256.Sum256([]byte(NormalizeText(text)))
	return hex.EncodeToString(sum[:])
}

// Materialize 校验候选 Claim 的证据，合并相同文本，并转换为领域对象。
func Materialize(spans []domain.Span, candidates []Candidate, extractorVersion string) ([]domain.Claim, []domain.ClaimEvidence) {
	spanByID := make(map[uuid.UUID]domain.Span, len(spans))
	for _, span := range spans {
		spanByID[span.ID] = span
	}

	claims := make([]domain.Claim, 0)
	evidenceList := make([]domain.ClaimEvidence, 0)
	claimIndex := make(map[string]int)
	seenEvidence := make(map[string]struct{})

	for _, candidate := range candidates {
		text := NormalizeText(candidate.Text)
		if text == "" {
			continue
		}

		confidence := candidate.Confidence
		if confidence <= 0 {
			confidence = 0.5
		}
		if confidence > 1 {
			confidence = 1
		}

		contentHash := ContentHash(text)
		claimID := domain.ClaimID(contentHash)

		for _, evidence := range candidate.Evidence {
			quote := strings.TrimSpace(evidence.Quote)
			if quote == "" {
				continue
			}
			span, ok := spanByID[evidence.SpanID]
			if !ok || !strings.Contains(span.Text, quote) {
				continue
			}

			supportType := strings.TrimSpace(evidence.SupportType)
			if supportType == "" {
				supportType = "supports"
			}
			if !isSupportType(supportType) {
				continue
			}

			index, exists := claimIndex[contentHash]
			if !exists {
				claim := domain.Claim{
					ID:               claimID,
					ContentHash:      contentHash,
					Text:             text,
					Status:           domain.ClaimActive,
					Confidence:       confidence,
					ExtractorVersion: extractorVersion,
				}
				if confidence < 0.5 {
					claim.Status = domain.ClaimNeedsReview
				}
				index = len(claims)
				claims = append(claims, claim)
				claimIndex[contentHash] = index
			} else if confidence > claims[index].Confidence {
				claims[index].Confidence = confidence
				if confidence >= 0.5 {
					claims[index].Status = domain.ClaimActive
				}
			}

			key := claimID.String() + "|" + evidence.SpanID.String() + "|" + quote
			if _, ok := seenEvidence[key]; ok {
				continue
			}
			seenEvidence[key] = struct{}{}
			evidenceList = append(evidenceList, domain.ClaimEvidence{
				ClaimID:          claimID,
				SpanID:           evidence.SpanID,
				Quote:            quote,
				SupportType:      supportType,
				ExtractorVersion: extractorVersion,
			})
		}
	}

	return claims, evidenceList
}

func isSupportType(value string) bool {
	switch value {
	case "supports", "contradicts", "qualifies":
		return true
	default:
		return false
	}
}
