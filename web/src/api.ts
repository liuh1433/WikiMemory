export interface SourceInfo {
  id: string
  content_hash: string
  filename: string
  mime_type: string
  byte_size: number
  page_count: number | null
  parse_status: string
  created_at: string
  updated_at: string
}

export interface DocumentSummary extends SourceInfo {
  span_count: number
  claim_count: number
  summary_page: PageRef | null
  latest_job: JobRef | null
}

export interface PageRef {
  id: string
  path: string
  title: string
}

export interface JobRef {
  id: string
  status: string
  attempts: number
  last_error: string | null
}

export interface IngestJob {
  id: string
  source_id: string
  status: string
  attempts: number
  last_error: string | null
  run_after: string
  created_at: string
  updated_at: string
}

export interface UploadResponse {
  duplicate: boolean
  source: SourceInfo
  job?: IngestJob
}

export interface PageSummary {
  id: string
  path: string
  type: string
  title: string
  status: string
  review_state: string
  source_id: string | null
  current_revision: number
  created_at: string
  updated_at: string
  claim_count: number
}

export interface PageDetail {
  id: string
  path: string
  type: string
  title: string
  content: string
  status: string
  review_state: string
  source_id: string | null
  current_revision: number
  created_at: string
  updated_at: string
  claim_count: number
  claims: ClaimDetail[]
}

export interface ClaimDetail {
  id: string
  content_hash: string
  text: string
  status: string
  confidence: number
  valid_from: string | null
  valid_to: string | null
  scope: string | null
  extractor_version: string
  created_at: string
  updated_at: string
  evidence: EvidenceDetail[]
}

export interface EvidenceDetail {
  id: string
  claim_id: string
  span_id: string
  quote: string
  support_type: string
  extractor_version: string
  created_at: string
  span: SpanInfo
  source: SourceReference
}

export interface SpanInfo {
  id: string
  source_id: string
  ordinal: number
  page: number | null
  section_path: string | null
  char_start: number
  char_end: number
  text: string
}

export interface SourceReference {
  id: string
  filename: string
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

const API_KEY_STORAGE_KEY = 'wikimemory.apiKey'

export function getStoredApiKey(): string {
  try {
    return window.localStorage.getItem(API_KEY_STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

export function setStoredApiKey(key: string) {
  try {
    if (key) {
      window.localStorage.setItem(API_KEY_STORAGE_KEY, key)
    } else {
      window.localStorage.removeItem(API_KEY_STORAGE_KEY)
    }
  } catch {
    // 浏览器禁用存储时，当前页面仍可继续使用本次输入的 Key。
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return '请求失败'
}

async function readPayload(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function errorFromPayload(status: number, payload: unknown): ApiError {
  const error = (payload as { error?: { code?: string; message?: string } } | null)?.error
  return new ApiError(
    status,
    error?.code ?? 'request_failed',
    error?.message ?? `请求失败（${status}）`,
  )
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  const apiKey = getStoredApiKey()
  if (apiKey) headers.set('X-API-Key', apiKey)

  let response: Response
  try {
    response = await fetch(path, { ...init, headers })
  } catch {
    throw new ApiError(0, 'network_error', '无法连接后端')
  }

  const payload = await readPayload(response)
  if (!response.ok) {
    throw errorFromPayload(response.status, payload)
  }
  return payload as T
}

export async function listDocuments(): Promise<DocumentSummary[]> {
  const data = await apiRequest<{ documents: DocumentSummary[] }>('/api/v1/documents')
  return data.documents
}

export async function listPages(sourceId?: string): Promise<PageSummary[]> {
  const query = sourceId ? `?source_id=${encodeURIComponent(sourceId)}` : ''
  const data = await apiRequest<{ pages: PageSummary[] }>(`/api/v1/pages${query}`)
  return data.pages
}

export async function getPage(id: string): Promise<PageDetail> {
  return apiRequest<PageDetail>(`/api/v1/pages/${encodeURIComponent(id)}`)
}

export async function getClaim(id: string): Promise<ClaimDetail> {
  return apiRequest<ClaimDetail>(`/api/v1/claims/${encodeURIComponent(id)}`)
}

export async function getJob(id: string): Promise<IngestJob> {
  return apiRequest<IngestJob>(`/api/v1/jobs/${encodeURIComponent(id)}`)
}

export function uploadDocument(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<UploadResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/v1/documents')

    const apiKey = getStoredApiKey()
    if (apiKey) xhr.setRequestHeader('X-API-Key', apiKey)

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100))
      }
    }
    xhr.onerror = () => reject(new ApiError(0, 'network_error', '无法连接后端'))
    xhr.onload = () => {
      let payload: unknown = null
      try {
        payload = xhr.responseText ? JSON.parse(xhr.responseText) : null
      } catch {
        payload = null
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(payload as UploadResponse)
        return
      }
      reject(errorFromPayload(xhr.status, payload))
    }

    const body = new FormData()
    body.append('file', file)
    xhr.send(body)
  })
}
