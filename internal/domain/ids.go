package domain

import (
	"fmt"

	"github.com/google/uuid"
)

// SpanID 根据来源、序号和内容校验和生成稳定的证据块 ID。
func SpanID(sourceID uuid.UUID, ordinal int, checksum string) uuid.UUID {
	return uuid.NewSHA1(uuid.NameSpaceURL, []byte(fmt.Sprintf("%s:%d:%s", sourceID.String(), ordinal, checksum)))
}

// ClaimID 根据规范化文本的内容哈希生成稳定的 Claim ID。
func ClaimID(contentHash string) uuid.UUID {
	return uuid.NewSHA1(uuid.NameSpaceURL, []byte("claim:"+contentHash))
}

// SourcePageID 生成来源摘要页的稳定 ID。
func SourcePageID(sourceID uuid.UUID) uuid.UUID {
	return uuid.NewSHA1(uuid.NameSpaceURL, []byte("page:source:"+sourceID.String()))
}
