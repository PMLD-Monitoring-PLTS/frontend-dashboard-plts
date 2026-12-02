import { clearSession, getSession } from '../auth/session'

export const API_BASE = '/api/v1'

export type FieldErrors = Record<string, string>

export class ApiError extends Error {
  constructor(
    /** 0 = server tidak terjangkau (fetch throw). */
    readonly status: number,
    message: string,
    readonly fieldErrors?: FieldErrors,
  ) {
    super(message)
    this.name = 'ApiError'
  }
  get unreachable() {
    return this.status === 0 || this.status >= 500
  }
}

type ValidationItem = { loc?: (string | number)[]; msg?: string }

/** Backend selalu memakai bentuk FastAPI {detail}: string, atau array untuk 422. */
export async function parseApiError(res: Response): Promise<ApiError> {
  let detail: unknown
  try {
    detail = ((await res.json()) as { detail?: unknown }).detail
  } catch {
    detail = undefined
  }
  if (typeof detail === 'string') return new ApiError(res.status, detail)
  if (Array.isArray(detail)) {
    const fieldErrors: FieldErrors = {}
    for (const item of detail as ValidationItem[]) {
      // loc berbentuk ["body", "email"] atau ["query", "limit"]; elemen terakhir adalah nama field.
      const field = item.loc?.at(-1)
      if (field !== undefined && item.msg) fieldErrors[String(field)] = item.msg
    }
    const first = Object.values(fieldErrors)[0]
    return new ApiError(res.status, first ?? 'Data yang dikirim tidak valid.', fieldErrors)
  }
  return new ApiError(res.status, `Permintaan gagal (HTTP ${res.status}).`)
}

let onUnauthorized: () => void = () => {}
/** Dipasang oleh router: hapus cache dan arahkan ke /login. */
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn
}

type Query = Record<string, string | number | undefined>

export type ApiOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: Query
  body?: unknown
  /** false untuk login. */
  auth?: boolean
  signal?: AbortSignal
}

export function buildUrl(path: string, query?: Query): string {
  // URLSearchParams meng-encode "+" pada offset +07:00 menjadi %2B.
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined) params.set(k, String(v))
  const qs = params.toString()
  return `${API_BASE}${path}${qs ? `?${qs}` : ''}`
}

export async function apiRequest(path: string, opts: ApiOptions = {}): Promise<Response> {
  const { method = 'GET', query, body, auth = true, signal } = opts
  const headers: Record<string, string> = {}
  const session = auth ? getSession() : null
  if (session) headers.Authorization = `Bearer ${session.token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let res: Response
  try {
    res = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new ApiError(0, 'Tidak dapat terhubung ke server.')
  }

  if (!res.ok) {
    const err = await parseApiError(res)
    // Versi FastAPI berbeda mengembalikan 401 atau 403 "Not authenticated" untuk header yang hilang.
    const sessionEnded = res.status === 401 || (res.status === 403 && err.message === 'Not authenticated')
    if (auth && sessionEnded) {
      clearSession()
      onUnauthorized()
    }
    throw err
  }
  return res
}

export async function apiJson<T>(path: string, opts?: ApiOptions): Promise<T> {
  const res = await apiRequest(path, opts)
  return (await res.json()) as T
}
