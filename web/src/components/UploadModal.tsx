import { useEffect, useRef, useState } from 'react'
import { Button, Modal, Progress, Spinner } from 'glisse'
import { ArrowRight, Check, FileText, Upload } from 'lucide-react'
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

function fileLabel(kind: DocKind) {
  if (kind === 'pdf') return 'PDF'
  if (kind === 'docx') return 'DOC'
  return 'MD'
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

  const footer =
    status === 'idle' ? (
      <>
        <Button onClick={onClose}>取消</Button>
        <Button
          variant="filled"
          icon={<ArrowRight size={18} />}
          onClick={begin}
        >
          开始编译
        </Button>
      </>
    ) : status === 'done' ? (
      <>
        <Button onClick={onClose}>关闭</Button>
        <Button
          variant="filled"
          icon={<FileText size={18} />}
          onClick={() => {
            onClose()
            onViewDocuments()
          }}
        >
          查看文档
        </Button>
      </>
    ) : null

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open && status !== 'processing') onClose()
      }}
      dismissible={status !== 'processing'}
      size="lg"
      className="upload-dialog"
      footer={footer}
    >
      <Modal.Header>
        <Modal.Title>编译一份新资料</Modal.Title>
        {status !== 'processing' ? (
          <Modal.Close aria-label="关闭上传" />
        ) : null}
      </Modal.Header>

      {status === 'idle' ? (
        <div className="upload-body">
          <p className="upload-description">
            上传后会自动解析、抽取 Claim，并把变化投影到 Wiki。
          </p>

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
            <span className={`file-tile ${fileKind}`}>{fileLabel(fileKind)}</span>
            <div>
              <strong>{fileName}</strong>
              <span>{fileSize} · 本地文件</span>
            </div>
            <Check size={16} />
          </div>

          <div className="upload-tip">
            解析完成后自动抽取 Claim，并更新受影响的 Wiki 页面。
          </div>
        </div>
      ) : null}

      {status === 'processing' ? (
        <div className="upload-body processing-body">
          <div className="processing-file">
            <span className={`file-tile ${fileKind}`}>{fileLabel(fileKind)}</span>
            <div>
              <strong>{fileName}</strong>
              <span>正在编译 · {stageNames[activeStep]}</span>
            </div>
            <span className="processing-percent">{percent}%</span>
          </div>

          <Progress
            aria-label="上传编译进度"
            className="upload-progress"
            value={progress}
            max={100}
          />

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
            <Spinner size="sm" aria-label="正在抽取 Claim" />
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
        </div>
      ) : null}
    </Modal>
  )
}
