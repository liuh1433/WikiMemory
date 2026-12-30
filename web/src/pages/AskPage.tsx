import { useEffect, useRef, useState } from 'react'
import {
  ArrowUp,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  CircleAlert,
  Clock3,
  Quote,
  Sparkles,
} from 'lucide-react'
import { RichText } from '../components/RichText'
import { CountUp } from '../components/OverviewMotion'
import { askPresets, evidence, wikiPages } from '../data/mock'
import type { AnswerBlock, AskPreset } from '../data/mock'

interface AskPageProps {
  onOpenWiki: (pageId: string) => void
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text?: string
  preset?: AskPreset
  loading?: boolean
}

function makeFallback(question: string): AskPreset {
  return {
    id: `custom-${Date.now()}`,
    question,
    shortQuestion: question,
    latency: '0.4s',
    evidenceIds: [],
    blocks: [
      {
        kind: 'callout',
        tone: 'info',
        text: '当前知识库里还没有足够的证据回答这个问题。',
      },
      {
        kind: 'paragraph',
        text: '可以换一种问法，或者先补充相关资料。',
      },
    ],
  }
}

function pickPreset(question: string) {
  const query = question.toLowerCase()
  if (/mem0|记忆/.test(query)) return askPresets[1]
  if (/更准|一定|准确/.test(query)) return askPresets[2]
  if (/编译|知识库|资料|来源/.test(query)) return askPresets[3]
  if (/wiki|rag|差异|区别/.test(query)) return askPresets[0]
  return makeFallback(question)
}

function renderBlock(
  block: AnswerBlock,
  index: number,
  interactive: boolean,
  onCitation: (id: string) => void,
  activeEvidence: string | null,
) {
  if (block.kind === 'callout') {
    return (
      <div className={`answer-callout ${block.tone ?? 'info'}`} key={index}>
        <CircleAlert size={17} />
        <span>
          <RichText
            text={block.text ?? ''}
            interactive={interactive}
            onCitation={interactive ? onCitation : undefined}
            activeCitation={activeEvidence}
          />
        </span>
      </div>
    )
  }

  if (block.kind === 'bullets') {
    return (
      <ul className="answer-list" key={index}>
        {(block.items ?? []).map((item) => (
          <li key={item}>
            <span className="bullet-mark">/</span>
            <RichText
              text={item}
              interactive={interactive}
              onCitation={interactive ? onCitation : undefined}
              activeCitation={activeEvidence}
            />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <p className="answer-paragraph" key={index}>
      <RichText
        text={block.text ?? ''}
        interactive={interactive}
        onCitation={interactive ? onCitation : undefined}
        activeCitation={activeEvidence}
      />
    </p>
  )
}

export function AskPage({ onOpenWiki }: AskPageProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 'u-1', role: 'user', text: askPresets[0].question },
    { id: 'a-1', role: 'assistant', preset: askPresets[0] },
  ])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(false)
  const [activeEvidenceId, setActiveEvidenceId] = useState<string | null>('e3')
  const timerRef = useRef<number | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  const latestAssistant = [...messages]
    .reverse()
    .find((message) => message.role === 'assistant' && message.preset)
  const latestAssistantId = latestAssistant?.id
  const activePreset = latestAssistant?.preset
  const evidenceCount = activePreset?.evidenceIds.length ?? 0
  const activeEvidence = evidence.find((item) => item.id === activeEvidenceId)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages, loading])

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  const ask = (preset: AskPreset, question: string) => {
    if (loading) return
    const id = Date.now()
    const userMessage = { id: `u-${id}`, role: 'user' as const, text: question }
    const pendingId = `a-${id}-pending`
    const answerId = `a-${id}`

    setMessages((current) => [
      ...current,
      userMessage,
      { id: pendingId, role: 'assistant', loading: true },
    ])
    setDraft('')
    setLoading(true)
    setActiveEvidenceId(preset.evidenceIds[0] ?? null)

    timerRef.current = window.setTimeout(() => {
      setMessages((current) =>
        current.map((message) =>
          message.id === pendingId
            ? { id: answerId, role: 'assistant', preset }
            : message,
        ),
      )
      setLoading(false)
    }, 750)
  }

  const submit = () => {
    const question = draft.trim()
    if (!question || loading) return
    ask(pickPreset(question), question)
  }

  return (
    <div className="page ask-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">ASK WITH EVIDENCE</div>
          <h1>问答与证据</h1>
          <p>基于已编译 Claim 回答；每个关键结论都能回到来源 Span。</p>
        </div>
        <div className="scope-chip">
          <span className="pulse-dot" />
          检索范围：全部资料
          <span className="scope-sep">·</span>
          {evidence.length} 个证据源
        </div>
      </div>

      <div className="ask-layout">
        <section className="panel chat-panel">
          <div className="chat-thread">
            {messages.map((message) => {
              if (message.loading) {
                return (
                  <div className="assistant-row" key={message.id}>
                    <div className="assistant-avatar">
                      <Sparkles size={16} />
                    </div>
                    <div className="typing-card">
                      <span className="typing-dots">
                        <i />
                        <i />
                        <i />
                      </span>
                      正在检索 Claim 并核验证据...
                    </div>
                  </div>
                )
              }

              if (message.role === 'user') {
                return (
                  <div className="user-row" key={message.id}>
                    <div className="user-bubble">{message.text}</div>
                  </div>
                )
              }

              const preset = message.preset
              if (!preset) return null

              return (
                <div className="assistant-row" key={message.id}>
                  <div className="assistant-avatar">
                    <Sparkles size={16} />
                  </div>
                  <div className="assistant-content">
                    <div className="assistant-meta">
                      <strong>WikiMemory</strong>
                      <span className="assistant-dot" />
                      <span>{preset.evidenceIds.length} 条证据</span>
                      <span className="assistant-dot" />
                      <span>{preset.latency}</span>
                    </div>

                    <div className="answer-blocks">
                      {preset.blocks.map((block, index) =>
                        renderBlock(
                          block,
                          index,
                          message.id === latestAssistantId,
                          setActiveEvidenceId,
                          activeEvidenceId,
                        ),
                      )}
                    </div>

                    <div className="assistant-footer">
                      {preset.wikiPageId ? (
                        <button
                          type="button"
                          className="source-link"
                          onClick={() => onOpenWiki(preset.wikiPageId!)}
                        >
                          <BookOpen size={14} />
                          {wikiPages.find((page) => page.id === preset.wikiPageId)?.title ?? '打开 Wiki'}
                          <ArrowUpRight size={13} />
                        </button>
                      ) : null}
                      {preset.evidenceIds.length > 0 ? (
                        <span className="answer-note">
                          <BadgeCheck size={14} />
                          引用已校验
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              )
            })}
            <div ref={endRef} />
          </div>

          <div className="chat-composer">
            <div className="sample-row">
              <span className="sample-label">试试：</span>
              {askPresets.map((preset) => (
                <button
                  type="button"
                  key={preset.id}
                  className="sample-chip"
                  disabled={loading}
                  onClick={() => ask(preset, preset.question)}
                >
                  {preset.shortQuestion}
                </button>
              ))}
            </div>
            <div className="composer-box">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    submit()
                  }
                }}
                placeholder="向知识库提问...（Shift + Enter 换行）"
                rows={2}
              />
              <button
                type="button"
                className="send-button"
                disabled={!draft.trim() || loading}
                aria-label="发送问题"
                onClick={submit}
              >
                <ArrowUp size={18} />
              </button>
            </div>
          </div>
        </section>

        <aside className="evidence-panel panel">
          <div className="evidence-head">
            <div>
              <div className="eyebrow">EVIDENCE</div>
              <h2>证据面板</h2>
            </div>
            <span className="count-bubble"><CountUp value={evidenceCount} /></span>
          </div>

          {evidenceCount > 0 ? (
            <div className="evidence-list">
              {(activePreset?.evidenceIds ?? []).map((id) => {
                const item = evidence.find((entry) => entry.id === id)
                if (!item) return null
                const isActive = activeEvidenceId === id
                return (
                  <button
                    type="button"
                    key={item.id}
                    className={`evidence-card ${isActive ? 'active' : ''}`}
                    onClick={() => setActiveEvidenceId(item.id)}
                  >
                    <div className="evidence-card-top">
                      <span className="evidence-status">
                        <i />
                        直接支持
                      </span>
                      <span className="evidence-confidence">
                        {Math.round(item.confidence * 100)}%
                      </span>
                    </div>
                    <div className="evidence-label">{item.label}</div>
                    <div className="evidence-locator">{item.locator}</div>
                    <blockquote>{item.quote}</blockquote>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="evidence-empty">
              <Quote size={22} />
              <strong>暂无相关证据</strong>
              <span>换一种问法，或先补充相关资料。</span>
            </div>
          )}

          {activeEvidence ? (
            <div className="evidence-detail">
              <div className="evidence-detail-head">
                <Quote size={15} />
                <span>当前证据</span>
              </div>
              <p>{activeEvidence.claim}</p>
              <div className="evidence-source">
                <span>{activeEvidence.source}</span>
                <span>{activeEvidence.locator}</span>
              </div>
            </div>
          ) : null}

          <div className="evidence-foot">
            <Clock3 size={14} />
            <span>证据由 Claim 与 Source Span 强绑定</span>
          </div>
        </aside>
      </div>
    </div>
  )
}
