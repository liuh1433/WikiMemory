import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, FileText, Loader2, Upload, X } from 'lucide-react'
import { errorMessage, getJob, listDocuments, uploadDocument } from '../api'
import type { DocumentSummary } from '../api'
import { documentFromSummary, formatBytes, kindFromFilename } from '../data/live'
import type { Document } from '../data/mock'

interface UploadModalProps {
  onClose: () => void
  onComplete: (document: Document) => void
  onViewDocuments: () => void
}

const stageNames = ['上传', '解析与抽取', '生成来源页']
const acceptedExtensions = /\.(md|markdown|txt)$/i

function delay(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

function isSupportedFile(name: string) {
  return acceptedExtensions.test(name)
}

async function findDocumentSummary(sourceId: string): Promise<DocumentSummary | undefined> {
  const documents = await listDocuments()
  return documents.find((document) => document.id === sourceId)
}

export function UploadModal({
  onClose,
  onComplete,
  onViewDocuments,
}: UploadModalProps) {
  const [file, setFile] = useState<File | null>(null)
  const [status, setStatus] = useState<'idle' | 'processing' | 'done' | 'error'>('idle')
  const [progress, setProgress] = useState(0)
  const [stage, setStage] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [completedDocument, setCompletedDocument] = useState<Document | null>(null)
  const [duplicate, setDuplicate] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const activeRef = useRef(true)
  const runningRef = useRef(false)

  useEffect(() => {
    activeRef.current = true
    return () => {
      activeRef.current = false
    }
  }, [])

  const handleFile = (nextFile: File | undefined) => {
    if (!nextFile) return
    if (!isSupportedFile(nextFile.name)) {
      setFile(null)
      setError('当前仅支持 Markdown（.md / .markdown）和 TXT 文件')
      return
    }
    setFile(nextFile)
    setError(null)
    setProgress(0)
    setStage(0)
  }

  const begin = async () => {
    if (!file || runningRef.current) return

    runningRef.current = true
    setStatus('processing')
    setError(null)
    setCompletedDocument(null)
    setDuplicate(false)
    setProgress(2)
    setStage(0)

    try {
      const response = await uploadDocument(file, (percent) => {
        if (activeRef.current) {
          setProgress(Math.max(2, Math.min(35, 8 + Math.round(percent * 0.27))))
        }
      })
      if (!activeRef.current) return

      let jobId = response.job?.id
      if (!jobId) {
        const summary = await findDocumentSummary(response.source.id)
        if (!activeRef.current) return
        if (summary?.parse_status === 'failed') {
          throw new Error(summary.latest_job?.last_error ?? '来源解析失败')
        }
        if (summary?.latest_job && summary.parse_status !== 'parsed') {
          jobId = summary.latest_job.id
        }
      }

      setStage(1)
      setProgress(45)

      if (jobId) {
        let finished = false
        for (let attempt = 0; attempt < 240; attempt += 1) {
          const job = await getJob(jobId)
          if (!activeRef.current) return

          if (job.status === 'succeeded') {
            finished = true
            break
          }
          if (job.status === 'failed' || job.status === 'needs_review') {
            throw new Error(job.last_error ?? '摄入任务失败')
          }

          setProgress(job.status === 'running' ? 65 : 45)
          await delay(500)
        }
        if (!finished) {
          throw new Error('摄入任务处理超时，请稍后在文档库查看结果')
        }
      }

      setStage(2)
      setProgress(90)

      const summary = await findDocumentSummary(response.source.id)
      if (!activeRef.current) return
      if (!summary) {
        throw new Error('未找到刚写入的文档')
      }

      const document = documentFromSummary(summary)
      setCompletedDocument(document)
      setDuplicate(response.duplicate)
      setProgress(100)
      setStatus('done')
      onComplete(document)
    } catch (cause) {
      if (!activeRef.current) return
      setError(errorMessage(cause))
      setStatus('error')
    } finally {
      runningRef.current = false
    }
  }

  const fileKind = file ? kindFromFilename(file.name) : 'markdown'
  const fileLabel = fileKind === 'text' ? 'TXT' : fileKind === 'pdf' ? 'PDF' : fileKind === 'docx' ? 'DOC' : 'MD'
  const fileSize = file ? formatBytes(file.size) : ''
  const percent = Math.round(progress)

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && status !== 'processing') {
          onClose()
        }
      }}
    >
      <section
        className="upload-modal"
        role="dialog"
        aria-modal="true"
        aria-label="上传并编译文档"
      >
        <div className="upload-head">
          <div>
            <div className="eyebrow">INGEST</div>
            <h2>编译一份新资料</h2>
            <p>上传后会自动解析、抽取 Claim，并生成来源摘要页。</p>
          </div>
          <button
            type="button"
            className="icon-button light"
            aria-label="关闭上传"
            onClick={onClose}
            disabled={status === 'processing'}
          >
            <X size={18} />
          </button>
        </div>

        {status === 'idle' ? (
          <div className="upload-body">
            <div
              className="drop-zone"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault()
                handleFile(event.dataTransfer.files[0])
              }}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  inputRef.current?.click()
                }
              }}
            >
              <span className="drop-icon">
                <Upload size={24} />
              </span>
              <strong>拖拽文件到这里，或点击选择</strong>
              <span>Markdown · TXT</span>
              <input
                ref={inputRef}
                type="file"
                accept=".md,.markdown,.txt"
                onChange={(event) => handleFile(event.target.files?.[0])}
                aria-label="选择文件"
              />
            </div>

            {file ? (
              <div className="file-preview">
                <span className={`file-tile ${fileKind}`}>{fileLabel}</span>
                <div>
                  <strong>{file.name}</strong>
                  <span>{fileSize} · 本地文件</span>
                </div>
                <Check size={16} />
              </div>
            ) : null}

            {error ? <div className="connection-error">{error}</div> : null}

            <div className="upload-tip">
              解析完成后会自动抽取 Claim，并生成可追溯的来源摘要页。
            </div>

            <div className="upload-actions">
              <button type="button" className="text-button" onClick={onClose}>
                取消
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={() => void begin()}
                disabled={!file}
              >
                开始编译
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        ) : null}

        {status === 'processing' ? (
          <div className="upload-body processing-body">
            <div className="processing-file">
              <span className={`file-tile ${fileKind}`}>{fileLabel}</span>
              <div>
                <strong>{file?.name ?? '正在处理'}</strong>
                <span>正在编译 · {stageNames[stage]}</span>
              </div>
              <span className="processing-percent">{percent}%</span>
            </div>

            <div className="upload-progress-track">
              <span style={{ width: `${progress}%` }} />
            </div>

            <div className="upload-steps">
              {stageNames.map((name, index) => {
                const state =
                  index < stage ? 'done' : index === stage ? 'active' : 'pending'
                return (
                  <div className={`upload-step ${state}`} key={name}>
                    <span className="upload-step-index">
                      {index < stage ? <Check size={12} /> : index + 1}
                    </span>
                    <span>{name}</span>
                  </div>
                )
              })}
            </div>

            <div className="processing-note">
              <Loader2 size={14} className="spin" />
              <span>正在解析文档、抽取 Claim 并校验证据。</span>
            </div>
          </div>
        ) : null}

        {status === 'error' ? (
          <div className="upload-body">
            <div className="connection-error">{error ?? '编译失败'}</div>
            <div className="upload-actions">
              <button type="button" className="text-button" onClick={onClose}>
                关闭
              </button>
              <button type="button" className="primary-button" onClick={() => void begin()}>
                重试
              </button>
            </div>
          </div>
        ) : null}

        {status === 'done' && completedDocument ? (
          <div className="upload-body done-body">
            <div className="done-mark">
              <Check size={26} />
            </div>
            <div className="done-copy">
              <h3>{duplicate ? '文件已存在，来源页已就绪。' : '编译完成，来源页已生成。'}</h3>
              <p>
                <strong>{completedDocument.title}</strong> 已生成 {completedDocument.claims} 条 Claim
                {' '}和 {completedDocument.spanCount ?? 0} 个证据块。
              </p>
            </div>

            <div className="done-stats">
              <div>
                <span>Claim</span>
                <strong>{completedDocument.claims}</strong>
              </div>
              <div>
                <span>证据块</span>
                <strong>{completedDocument.spanCount ?? 0}</strong>
              </div>
              <div>
                <span>来源页</span>
                <strong>{completedDocument.wikiPages}</strong>
              </div>
            </div>

            <div className="upload-actions">
              <button type="button" className="text-button" onClick={onClose}>
                关闭
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  onClose()
                  onViewDocuments()
                }}
              >
                <FileText size={15} />
                查看文档
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  )
}
