import { useEffect, useState } from 'react'
import { Eye, EyeOff, KeyRound, X } from 'lucide-react'
import {
  errorMessage,
  getStoredApiKey,
  listDocuments,
  setStoredApiKey,
} from '../api'

interface ConnectionModalProps {
  onClose: () => void
  onConnected: (apiKey: string) => void
}

export function ConnectionModal({ onClose, onConnected }: ConnectionModalProps) {
  const [apiKey, setApiKey] = useState(getStoredApiKey)
  const [showKey, setShowKey] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [saving, onClose])

  const connect = async () => {
    const nextKey = apiKey.trim()
    if (!nextKey) {
      setError('请输入 API Key')
      return
    }

    setSaving(true)
    setError(null)
    const previous = getStoredApiKey()
    setStoredApiKey(nextKey)

    try {
      await listDocuments()
      onConnected(nextKey)
      onClose()
    } catch (cause) {
      setStoredApiKey(previous)
      setError(errorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const disconnect = () => {
    setStoredApiKey('')
    onConnected('')
    onClose()
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose()
      }}
    >
      <section
        className="upload-modal connection-modal"
        role="dialog"
        aria-modal="true"
        aria-label="连接后端"
      >
        <div className="upload-head">
          <div>
            <div className="eyebrow">CONNECTION</div>
            <h2>连接后端</h2>
            <p>输入 API Key 后加载文档、Claim 与来源摘要页。</p>
          </div>
          <button
            type="button"
            className="icon-button light"
            aria-label="关闭连接设置"
            onClick={onClose}
            disabled={saving}
          >
            <X size={18} />
          </button>
        </div>

        <form
          className="connection-body"
          onSubmit={(event) => {
            event.preventDefault()
            void connect()
          }}
        >
          <label className="connection-label" htmlFor="api-key-input">
            API Key
          </label>
          <div className="connection-input-row">
            <KeyRound size={17} />
            <input
              id="api-key-input"
              className="connection-input"
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder="输入后端 API Key"
              autoComplete="off"
              autoFocus
            />
            <button
              type="button"
              className="icon-button light"
              aria-label={showKey ? '隐藏 API Key' : '显示 API Key'}
              onClick={() => setShowKey((current) => !current)}
            >
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <p className="connection-hint">
            API Key 由服务器环境变量 WIKIMEMORY_API_KEY 配置，只保存在当前浏览器。
          </p>
          {error ? <div className="connection-error">{error}</div> : null}

          <div className="upload-actions">
            {getStoredApiKey() ? (
              <button type="button" className="text-button" onClick={disconnect}>
                断开连接
              </button>
            ) : (
              <span />
            )}
            <div className="connection-actions">
              <button type="button" className="text-button" onClick={onClose} disabled={saving}>
                取消
              </button>
              <button
                type="submit"
                className="primary-button"
                disabled={saving || !apiKey.trim()}
              >
                {saving ? '连接中...' : '连接'}
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  )
}
