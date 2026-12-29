import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  FileText,
  Loader2,
  Upload,
  X,
} from 'lucide-react'
import { uploadDemoDocument } from '../data/mock'
import type { DocKind, Document } from '../data/mock'

interface UploadModalProps {
  onClose: () => void
  onComplete: (document: Document) => void
  onViewDocuments: () => void
}

const stageNames = ['上传', '解析', '抽取', '编译', '索引']

function kindFromName(name: string): DocKind {
  if (name.toLowerCase().endsWith('.pdf')) return 'pdf'
  if (name.toLowerCase().endsWith('.docx')) return 'docx'
  return 'markdown'
}

function formatFileSize(size: number) {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

function stepFromProgress(progress: number) {
  if (progress < 15) return 0
  if (progress < 40) return 1
  if (progress < 70) return 2
  if (progress < 92) return 3
  return 4
}

export function UploadModal({
  onClose,
  onComplete,
  onViewDocuments,
}: UploadModalProps) {
  const [fileName, setFileName] = useState(uploadDemoDocument.title)
  const [fileSize, setFileSize] = useState(uploadDemoDocument.size)
  const [fileKind, setFileKind] = useState<DocKind>('markdown')
  const [status, setStatus] = useState<'idle' | 'processing' | 'done'>('idle')
  const [progress, setProgress] = useState(0)
  const timerRef = useRef<number | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const progressRef = useRef(0)

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
    }
  }, [])

  const begin = () => {
    if (status === 'processing') return
    setStatus('processing')
    progressRef.current = 2
    setProgress(2)

    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = window.setInterval(() => {
      const next = Math.min(100, progressRef.current + 7)
      progressRef.current = next
      setProgress(next)

      if (next >= 100) {
        if (timerRef.current) window.clearInterval(timerRef.current)
        timerRef.current = null
        setStatus('done')
        onComplete({
          ...uploadDemoDocument,
          id: `upload-${Date.now()}`,
          title: fileName,
          kind: fileKind,
          size: fileSize,
          status: 'compiled',
          progress: 100,
          updatedAt: '刚刚',
        })
      }
    }, 320)
  }

  const handleFile = (file: File | undefined) => {
    if (!file) return
    const kind = kindFromName(file.name)
    setFileName(file.name)
    setFileKind(kind)
    setFileSize(formatFileSize(file.size))
    setStatus('idle')
    setProgress(0)
  }

  const activeStep = stepFromProgress(progress)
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
            <p>上传后会自动解析、抽取 Claim，并把变化投影到 Wiki。</p>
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
              <span>PDF · Markdown · DOCX · HTML · TXT</span>
              <input
                ref={inputRef}
                type="file"
                accept=".pdf,.md,.markdown,.docx,.txt,.html"
                onChange={(event) => handleFile(event.target.files?.[0])}
                aria-label="选择文件"
              />
            </div>

            <div className="file-preview">
              <span className={`file-tile ${fileKind}`}>
                {fileKind === 'pdf' ? 'PDF' : fileKind === 'docx' ? 'DOC' : 'MD'}
              </span>
              <div>
                <strong>{fileName}</strong>
                <span>
                  {fileSize} · 本地演示文件
                </span>
              </div>
              <Check size={16} />
            </div>

            <div className="upload-tip">
              这里只模拟 UI 流程，不会真正上传到后端；接入后会进入真实的
              `POST /api/v1/documents`。
            </div>

            <div className="upload-actions">
              <button type="button" className="text-button" onClick={onClose}>
                取消
              </button>
              <button type="button" className="primary-button" onClick={begin}>
                开始编译
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        ) : null}

        {status === 'processing' ? (
          <div className="upload-body processing-body">
            <div className="processing-file">
              <span className={`file-tile ${fileKind}`}>
                {fileKind === 'pdf' ? 'PDF' : fileKind === 'docx' ? 'DOC' : 'MD'}
              </span>
              <div>
                <strong>{fileName}</strong>
                <span>正在编译 · {stageNames[activeStep]}</span>
              </div>
              <span className="processing-percent">{percent}%</span>
            </div>

            <div className="upload-progress-track">
              <span style={{ width: `${progress}%` }} />
            </div>

            <div className="upload-steps">
              {stageNames.map((name, index) => {
                const state =
                  index < activeStep ? 'done' : index === activeStep ? 'active' : 'pending'
                return (
                  <div className={`upload-step ${state}`} key={name}>
                    <span className="upload-step-index">
                      {index < activeStep ? <Check size={12} /> : index + 1}
                    </span>
                    <span>{name}</span>
                  </div>
                )
              })}
            </div>

            <div className="processing-note">
              <Loader2 size={14} className="spin" />
              <span>正在抽取 Claim，并校验每条证据的 Span。</span>
            </div>
          </div>
        ) : null}

        {status === 'done' ? (
          <div className="upload-body done-body">
            <div className="done-mark">
              <Check size={26} />
            </div>
            <div className="done-copy">
              <h3>编译完成，Wiki 已更新。</h3>
              <p>
                <strong>{fileName}</strong> 已生成 {uploadDemoDocument.claims} 条 Claim 和{' '}
                {uploadDemoDocument.wikiPages} 个页面。
              </p>
            </div>

            <div className="done-stats">
              <div>
                <span>新增 Claim</span>
                <strong>+{uploadDemoDocument.claims}</strong>
              </div>
              <div>
                <span>更新页面</span>
                <strong>+{uploadDemoDocument.wikiPages}</strong>
              </div>
              <div>
                <span>引用支持率</span>
                <strong>100%</strong>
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
