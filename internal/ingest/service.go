package ingest

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"path"
	"path/filepath"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"

	"wikimemory/internal/domain"
	"wikimemory/internal/parsing"
)

var (
	ErrEmptyFile           = errors.New("文件为空")
	ErrFileTooLarge        = errors.New("文件过大")
	ErrInvalidUTF8         = errors.New("文件不是有效的 UTF-8 文本")
	ErrUnsupportedFileType = errors.New("不支持的文件类型")
	ErrInvalidFilename     = errors.New("文件名无效")
)

const defaultMaxUploadBytes = int64(20 << 20)

// UploadInput 是进入上传用例的文件内容。
type UploadInput struct {
	Filename string
	Data     []byte
}

// UploadResult 是来源入库并创建任务后的结果。
type UploadResult struct {
	Source    domain.Source
	Job       domain.IngestJob
	Duplicate bool
}

// Service 实现文档上传与查询用例。
type Service struct {
	repo           Repository
	dataDir        string
	maxUploadBytes int64
}

// NewService 构造摄入服务。
func NewService(repo Repository, dataDir string, maxUploadBytes int64) *Service {
	if maxUploadBytes <= 0 {
		maxUploadBytes = defaultMaxUploadBytes
	}
	return &Service{
		repo:           repo,
		dataDir:        dataDir,
		maxUploadBytes: maxUploadBytes,
	}
}

// Upload 保存原始文档并创建摄入任务。
func (s *Service) Upload(ctx context.Context, input UploadInput) (UploadResult, error) {
	if len(input.Data) == 0 || len(bytes.TrimSpace(input.Data)) == 0 {
		return UploadResult{}, ErrEmptyFile
	}
	if int64(len(input.Data)) > s.maxUploadBytes {
		return UploadResult{}, ErrFileTooLarge
	}
	if !utf8.Valid(input.Data) {
		return UploadResult{}, ErrInvalidUTF8
	}

	filename, ok := sanitizeFilename(input.Filename)
	if !ok {
		return UploadResult{}, ErrInvalidFilename
	}
	if !parsing.IsSupported(filename) {
		return UploadResult{}, ErrUnsupportedFileType
	}

	ext := parsing.Extension(filename)
	mimeType := "text/plain; charset=utf-8"
	if ext == ".md" || ext == ".markdown" {
		mimeType = "text/markdown; charset=utf-8"
	}

	sum := sha256.Sum256(input.Data)
	contentHash := hex.EncodeToString(sum[:])

	existing, found, err := s.repo.FindSourceByHash(ctx, contentHash)
	if err != nil {
		return UploadResult{}, fmt.Errorf("按内容哈希查询来源失败: %w", err)
	}
	if found {
		return UploadResult{Source: existing, Duplicate: true}, nil
	}

	storagePath := path.Join("raw", contentHash+ext)
	if err := s.writeRawFile(storagePath, input.Data); err != nil {
		return UploadResult{}, fmt.Errorf("保存原始文件失败: %w", err)
	}

	source, job, created, err := s.repo.CreateSourceAndJob(ctx, CreateSourceInput{
		ContentHash: contentHash,
		Filename:    filename,
		MIMEType:    mimeType,
		StoragePath: storagePath,
		ByteSize:    int64(len(input.Data)),
	})
	if err != nil {
		return UploadResult{}, fmt.Errorf("创建来源与任务失败: %w", err)
	}
	if !created {
		return UploadResult{Source: source, Duplicate: true}, nil
	}

	return UploadResult{Source: source, Job: job}, nil
}

// Source 查询一份来源文档。
func (s *Service) Source(ctx context.Context, id uuid.UUID) (domain.Source, error) {
	return s.repo.GetSource(ctx, id)
}

// Job 查询一个摄入任务。
func (s *Service) Job(ctx context.Context, id uuid.UUID) (domain.IngestJob, error) {
	return s.repo.GetJob(ctx, id)
}

// ListDocuments 查询来源列表及聚合计数。
func (s *Service) ListDocuments(ctx context.Context) ([]domain.SourceSummary, error) {
	return s.repo.ListSourceSummaries(ctx)
}

// ListPages 查询页面列表，可按来源过滤。
func (s *Service) ListPages(ctx context.Context, sourceID *uuid.UUID) ([]domain.PageSummary, error) {
	return s.repo.ListPages(ctx, sourceID)
}

// Page 查询页面正文及其引用的 Claim。
func (s *Service) Page(ctx context.Context, id uuid.UUID) (domain.PageDetail, error) {
	return s.repo.GetPageDetail(ctx, id)
}

// Claim 查询 Claim 及全部证据。
func (s *Service) Claim(ctx context.Context, id uuid.UUID) (domain.ClaimDetail, error) {
	return s.repo.GetClaimDetail(ctx, id)
}

func (s *Service) writeRawFile(storagePath string, data []byte) error {
	rawDir := filepath.Join(s.dataDir, "raw")
	if err := os.MkdirAll(rawDir, 0o755); err != nil {
		return err
	}

	finalPath := filepath.Join(s.dataDir, filepath.FromSlash(storagePath))
	if _, err := os.Stat(finalPath); err == nil {
		return nil
	} else if !errors.Is(err, os.ErrNotExist) {
		return err
	}

	tmp, err := os.CreateTemp(rawDir, ".upload-*")
	if err != nil {
		return err
	}
	tmpName := tmp.Name()
	defer os.Remove(tmpName)

	if _, err := tmp.Write(data); err != nil {
		_ = tmp.Close()
		return err
	}
	if err := tmp.Chmod(0o600); err != nil {
		_ = tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}

	if err := os.Rename(tmpName, finalPath); err != nil {
		if _, statErr := os.Stat(finalPath); statErr == nil {
			return nil
		}
		return err
	}
	return nil
}

func sanitizeFilename(filename string) (string, bool) {
	name := path.Base(strings.ReplaceAll(filename, "\\", "/"))
	name = strings.TrimSpace(name)
	if name == "" || name == "." || name == ".." || name == "/" {
		return "", false
	}
	if strings.ContainsRune(name, 0) || len([]rune(name)) > 200 {
		return "", false
	}
	return name, true
}
