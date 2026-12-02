import type { components } from './schema'
import { ApiError, apiJson, apiRequest } from './client'
import type { HistoryInterval } from '../lib/history'
import { HISTORY_LIMIT } from '../lib/history'
import { toWibIso } from '../lib/time'

type S = components['schemas']

export async function login(email: string, password: string) {
  return apiJson<S['LoginResponse']>('/auth/login', {
    method: 'POST',
    body: { email, password },
    auth: false,
  })
}

/** Metode login yang aktif di backend; gagal = anggap hanya password. */
export async function authProviders(): Promise<{ google: boolean }> {
  try {
    return await apiJson<{ google: boolean }>('/auth/providers', { auth: false })
  } catch {
    return { google: false }
  }
}

/** Backend tidak mencabut token; dipanggil best-effort, kegagalan diabaikan. */
export async function logout() {
  try {
    await apiRequest('/auth/logout', { method: 'POST' })
  } catch {
    // sengaja diabaikan
  }
}

/** null kalau belum ada data (404), bukan error. */
export async function getLatest(signal?: AbortSignal) {
  try {
    return (await apiJson<S['RealtimeResponse']>('/telemetry/latest', { signal })).data
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null
    throw e
  }
}

export async function getSystemStatus(signal?: AbortSignal) {
  return (await apiJson<S['SystemStatusResponse']>('/system/status', { signal })).data
}

export async function getHistory(from: Date, to: Date, interval: HistoryInterval, signal?: AbortSignal) {
  const res = await apiJson<S['HistoryResponse']>('/telemetry/history', {
    query: { from: toWibIso(from), to: toWibIso(to), interval, limit: HISTORY_LIMIT },
    signal,
  })
  return res.data
}

export async function getThresholds(signal?: AbortSignal) {
  return (await apiJson<S['ThresholdsResponse']>('/alerts/config', { signal })).data
}

export async function putThresholds(config: S['ThresholdsConfig']) {
  return (await apiJson<S['ThresholdsResponse']>('/alerts/config', { method: 'PUT', body: config })).data
}

export type AlertLogQuery = {
  from?: Date
  to?: Date
  level?: 'warning' | 'critical'
  state?: 'active' | 'resolved'
  cursor?: string
  limit?: number
}

export async function getAlertLog(q: AlertLogQuery, signal?: AbortSignal) {
  const res = await apiJson<S['AlertsLogResponse']>('/alerts/log', {
    query: {
      from: q.from && toWibIso(q.from),
      to: q.to && toWibIso(q.to),
      level: q.level,
      state: q.state,
      cursor: q.cursor,
      limit: q.limit,
    },
    signal,
  })
  return res.data
}

export async function ackAlert(id: string) {
  return (await apiJson<S['AlertResponse']>(`/alerts/log/${encodeURIComponent(id)}/ack`, { method: 'POST' })).data
}

export async function getMe(signal?: AbortSignal) {
  return (await apiJson<S['MeResponse']>('/auth/me', { signal })).data
}

export async function changePassword(current_password: string, new_password: string) {
  return apiJson<S['LogoutResponse']>('/auth/change-password', { method: 'POST', body: { current_password, new_password } })
}

// pending: permintaan akses dari login Google yang belum disetujui (belum ada di schema hasil generate)
export type UserItem = S['UserItem'] & { pending?: boolean }

export async function listUsers(signal?: AbortSignal): Promise<UserItem[]> {
  return (await apiJson<S['UsersResponse']>('/users', { signal })).data
}

export async function rejectUser(id: number) {
  await apiRequest(`/users/${id}`, { method: 'DELETE' })
}

export async function createUser(body: { email: string; role: 'admin' | 'viewer'; password?: string }) {
  return (await apiJson<S['UserResponse']>('/users', { method: 'POST', body })).data
}

export async function updateUser(id: number, body: { role?: 'admin' | 'viewer'; is_active?: boolean }) {
  return (await apiJson<S['UserResponse']>(`/users/${id}`, { method: 'PATCH', body })).data
}

export async function getDaily(from: Date, to: Date, signal?: AbortSignal) {
  return (await apiJson<S['DailyResponse']>('/telemetry/daily', { query: { from: toWibIso(from), to: toWibIso(to) }, signal })).data
}

export async function getWeather(signal?: AbortSignal) {
  return (await apiJson<S['WeatherResponse']>('/weather', { signal })).data
}

/** CSV butuh header Bearer, jadi diunduh lewat fetch + blob, bukan <a href>. */
export async function downloadCsv(from: Date, to: Date) {
  const res = await apiRequest('/telemetry/export/csv', { query: { from: toWibIso(from), to: toWibIso(to) } })
  const disposition = res.headers.get('Content-Disposition') ?? ''
  const filename = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? 'telemetry.csv'
  const url = URL.createObjectURL(await res.blob())
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.append(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
  return filename
}

export type DemoState = {
  weather: 'clear' | 'cloudy' | 'rain' | null
  fault: 'battery_low' | 'overload' | null
  fault_until: string | null
  version: number
}

export async function getDemo(signal?: AbortSignal) {
  return (await apiJson<{ data: DemoState }>('/demo', { signal })).data
}

export async function putDemoWeather(weather: DemoState['weather']) {
  return (await apiJson<{ data: DemoState }>('/demo/weather', { method: 'PUT', body: { weather } })).data
}

export async function startDemoFault(fault: NonNullable<DemoState['fault']>, minutes: number) {
  return (await apiJson<{ data: DemoState }>('/demo/fault', { method: 'POST', body: { fault, minutes } })).data
}

export async function stopDemoFault() {
  return (await apiJson<{ data: DemoState }>('/demo/fault', { method: 'DELETE' })).data
}
