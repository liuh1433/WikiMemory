package ingest

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/google/uuid"

	"wikimemory/internal/domain"
)

type fakeRepository struct {
	sources       map[string]domain.Source
	createCalls   int
	lastCreate    CreateSourceInput
	createdSource domain.Source
	createdJob    domain.IngestJob
	completeCalls int
	lastComplete  CompleteIngestInput
}

func newFakeRepository() *fakeRepository {
	return &fakeRepository{sources: make(map[string]domain.Source)}
}

func (r *fakeRepository) FindSourceByHash(_ context.Context, contentHash string) (domain.Source, bool, error) {
	source, ok := r.sources[contentHash]
	return source, ok, nil
}

func (r *fakeRepository) CreateSourceAndJob(_ context.Context, input CreateSourceInput) (domain.Source, domain.IngestJob, bool, error) {
	r.createCalls++
	r.lastCreate = input
	if source, ok := r.sources[input.ContentHash]; ok {
		return source, domain.IngestJob{}, false, nil
	}

	now := time.Now().UTC()
	source := domain.Source{
		ID:          uuid.New(),
		ContentHash: input.ContentHash,
		Filename:    input.Filename,
		MIMEType:    input.MIMEType,
		StoragePath: input.StoragePath,
		ByteSize:    input.ByteSize,
		ParseStatus: domain.SourceParsePending,
		CreatedAt:   now,
		UpdatedAt:   now,
	}
	job := domain.IngestJob{
		ID:        uuid.New(),
		SourceID:  source.ID,
		Status:    domain.JobQueued,
		RunAfter:  now,
		CreatedAt: now,
		UpdatedAt: now,
	}
	r.sources[input.ContentHash] = source
	r.createdSource = source
	r.createdJob = job
	return source, job, true, nil
}

func (r *fakeRepository) GetSource(_ context.Context, id uuid.UUID) (domain.Source, error) {
	for _, source := range r.sources {
		if source.ID == id {
			return source, nil
		}
	}
	return domain.Source{}, domain.ErrNotFound
}

func (r *fakeRepository) GetJob(_ context.Context, id uuid.UUID) (domain.IngestJob, error) {
	if r.createdJob.ID == id {
		return r.createdJob, nil
	}
	return domain.IngestJob{}, domain.ErrNotFound
}

func (r *fakeRepository) ListSourceSummaries(_ context.Context) ([]domain.SourceSummary, error) {
	return nil, nil
}

func (r *fakeRepository) ListPages(_ context.Context, _ *uuid.UUID) ([]domain.PageSummary, error) {
	return nil, nil
}

func (r *fakeRepository) GetPageDetail(_ context.Context, _ uuid.UUID) (domain.PageDetail, error) {
	return domain.PageDetail{}, nil
}

func (r *fakeRepository) GetClaimDetail(_ context.Context, _ uuid.UUID) (domain.ClaimDetail, error) {
	return domain.ClaimDetail{}, nil
}

func (r *fakeRepository) ClaimJob(_ context.Context, _ string, _ time.Duration, _ int) (*ClaimedJob, error) {
	return nil, nil
}

func (r *fakeRepository) CompleteIngest(_ context.Context, input CompleteIngestInput) error {
	r.completeCalls++
	r.lastComplete = input
	return nil
}

func (r *fakeRepository) FailJob(_ context.Context, _, _ uuid.UUID, _ string, _ int) error {
	return nil
}

func TestUploadCreatesSourceAndJob(t *testing.T) {
	repo := newFakeRepository()
	dataDir := t.TempDir()
	service := NewService(repo, dataDir, 1<<20)
	content := []byte("# 标题\n\n正文\n")

	result, err := service.Upload(context.Background(), UploadInput{Filename: `C:\docs\notes.md`, Data: content})
	if err != nil {
		t.Fatalf("Upload() error = %v", err)
	}
	if result.Duplicate {
		t.Fatal("Duplicate = true, want false")
	}
	if result.Source.ID == uuid.Nil || result.Job.ID == uuid.Nil {
		t.Fatalf("IDs are empty: source=%v job=%v", result.Source.ID, result.Job.ID)
	}
	if result.Source.Filename != "notes.md" {
		t.Fatalf("Filename = %q", result.Source.Filename)
	}
	if result.Source.MIMEType != "text/markdown; charset=utf-8" {
		t.Fatalf("MIMEType = %q", result.Source.MIMEType)
	}
	if result.Job.Status != domain.JobQueued {
		t.Fatalf("Job.Status = %q", result.Job.Status)
	}

	sum := sha256.Sum256(content)
	hash := hex.EncodeToString(sum[:])
	if result.Source.ContentHash != hash {
		t.Fatalf("ContentHash = %q, want %q", result.Source.ContentHash, hash)
	}

	filePath := filepath.Join(dataDir, "raw", hash+".md")
	stored, err := os.ReadFile(filePath)
	if err != nil {
		t.Fatalf("读回上传文件失败: %v", err)
	}
	if string(stored) != string(content) {
		t.Fatalf("上传文件内容不一致")
	}
	if repo.createCalls != 1 {
		t.Fatalf("createCalls = %d, want 1", repo.createCalls)
	}
}

func TestUploadDuplicateIsIdempotent(t *testing.T) {
	repo := newFakeRepository()
	service := NewService(repo, t.TempDir(), 1<<20)
	content := []byte("重复的正文\n")

	first, err := service.Upload(context.Background(), UploadInput{Filename: "notes.md", Data: content})
	if err != nil {
		t.Fatalf("first Upload() error = %v", err)
	}
	second, err := service.Upload(context.Background(), UploadInput{Filename: "notes.md", Data: content})
	if err != nil {
		t.Fatalf("second Upload() error = %v", err)
	}

	// 第一次写入后 FindSourceByHash 应直接命中，因此第二次不会创建任务。
	if !second.Duplicate {
		t.Fatal("second Duplicate = false, want true")
	}
	if second.Source.ID != first.Source.ID {
		t.Fatalf("duplicate source id = %v, want %v", second.Source.ID, first.Source.ID)
	}
	if second.Job.ID != uuid.Nil {
		t.Fatalf("duplicate job id = %v, want empty", second.Job.ID)
	}
	if repo.createCalls != 1 {
		t.Fatalf("createCalls = %d, want 1", repo.createCalls)
	}
}

func TestUploadRejectsUnsupportedAndOversized(t *testing.T) {
	tests := []struct {
		name     string
		input    UploadInput
		maxBytes int64
		wantErr  error
	}{
		{
			name:     "unsupported",
			input:    UploadInput{Filename: "notes.pdf", Data: []byte("pdf")},
			maxBytes: 1 << 20,
			wantErr:  ErrUnsupportedFileType,
		},
		{
			name:     "too large",
			input:    UploadInput{Filename: "notes.md", Data: []byte("12345")},
			maxBytes: 3,
			wantErr:  ErrFileTooLarge,
		},
		{
			name:     "empty",
			input:    UploadInput{Filename: "notes.md", Data: []byte(" \n")},
			maxBytes: 1 << 20,
			wantErr:  ErrEmptyFile,
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			service := NewService(newFakeRepository(), t.TempDir(), test.maxBytes)
			_, err := service.Upload(context.Background(), test.input)
			if !errors.Is(err, test.wantErr) {
				t.Fatalf("Upload() error = %v, want %v", err, test.wantErr)
			}
		})
	}
}
