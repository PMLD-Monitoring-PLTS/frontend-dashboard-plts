/**
 * Renderer kartu PNG untuk bot Telegram. Memakai ulang ilustrasi SkyScene dashboard (SVG),
 * lalu diubah ke PNG dengan resvg tanpa browser. Hanya bisa diakses dari jaringan compose
 * dan wajib X-Service-Key.
 */
import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { timingSafeEqual } from 'node:crypto'
import { renderToStaticMarkup } from 'react-dom/server'
import { Resvg } from '@resvg/resvg-js'
import type { ReactElement } from 'react'
import type { AlertItem, HistoryData, RealtimeData, WeatherData } from '../src/api/types'
import { startOfWibDay, toWibIso } from '../src/lib/time'
import { DailyCard, StatusCard, W } from './cards'

const API = (process.env.BACKEND_API_URL ?? 'http://backend:3000/api/v1').replace(/\/$/, '')
const EMAIL = process.env.SUPERADMIN_EMAIL ?? ''
const PASSWORD = process.env.SUPERADMIN_PASSWORD ?? ''
const SERVICE_KEY = process.env.SERVICE_API_KEY ?? ''
const PORT = Number(process.env.PORT ?? 4000)
if (!SERVICE_KEY || !PASSWORD) throw new Error('SERVICE_API_KEY dan SUPERADMIN_PASSWORD wajib diisi')

// IBM Plex TTF resmi (lisensi OFL, renderer/fonts). resvg hanya membaca TTF/OTF, bukan WOFF2 dari web,
// dan resvg-js 2.6 hanya menerima path file (opsi fontBuffers diabaikan diam-diam).
const FONT_DIR = fileURLToPath(new URL('../renderer/fonts/', import.meta.url))
const FONTS = ['IBMPlexSans-Regular.ttf', 'IBMPlexSans-SemiBold.ttf', 'IBMPlexMono-Medium.ttf'].map((f) => join(FONT_DIR, f))
for (const f of FONTS) if (!existsSync(f)) throw new Error(`Font tidak ditemukan: ${f}`)

type DailyRow = { date: string; panel_wh: number; load_wh: number; battery_vmin: number; coverage: number }

let token: string | null = null

async function login() {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  })
  if (!res.ok) throw new Error(`Login gagal (${res.status})`)
  token = ((await res.json()) as { access_token: string }).access_token
}

async function api<T>(path: string, query: Record<string, string> = {}): Promise<T | null> {
  const url = `${API}${path}?${new URLSearchParams(query)}`
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!token) await login()
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    if (res.status === 401) {
      token = null
      continue
    }
    if (res.status === 404 || res.status === 503) return null
    if (!res.ok) throw new Error(`${path} gagal (${res.status})`)
    return ((await res.json()) as { data: T }).data
  }
  throw new Error(`${path} ditolak setelah login ulang`)
}

function png(el: ReactElement): Buffer {
  const svg = renderToStaticMarkup(el)
  const r = new Resvg(svg, {
    fitTo: { mode: 'width', value: W },
    font: { fontFiles: FONTS, loadSystemFonts: false, defaultFontFamily: 'IBM Plex Sans' },
  })
  return r.render().asPng()
}

async function statusPng(alertId?: string): Promise<Buffer | null> {
  const now = new Date()
  const [data, weather, daily] = await Promise.all([
    api<RealtimeData>('/telemetry/latest'),
    api<WeatherData>('/weather'),
    api<DailyRow[]>('/telemetry/daily', { from: toWibIso(startOfWibDay(now)), to: toWibIso(now) }),
  ])
  if (!data) return null
  let alert: AlertItem | undefined
  if (alertId) {
    // Ambil satu alert lewat cursor: cursor = id berikutnya, limit 1
    const n = Number(alertId.replace('alrt_', ''))
    const log = await api<{ alerts: AlertItem[] }>('/alerts/log', { cursor: `alrt_${n + 1}`, limit: '1' })
    alert = log?.alerts.find((a) => a.id === alertId)
  }
  return png(<StatusCard data={data} weather={weather} alert={alert} now={now} todayWh={daily?.at(-1)?.panel_wh ?? 0} />)
}

async function dailyPng(): Promise<Buffer> {
  const now = new Date()
  const from = startOfWibDay(now)
  const [history, daily, weather, warn, crit] = await Promise.all([
    api<HistoryData>('/telemetry/history', { from: toWibIso(from), to: toWibIso(now), interval: '5m', limit: '1000' }),
    api<DailyRow[]>('/telemetry/daily', {
      from: toWibIso(from),
      to: toWibIso(now),
    }),
    api<WeatherData>('/weather'),
    api<{ alerts: AlertItem[] }>('/alerts/log', { from: toWibIso(from), level: 'warning', limit: '200' }),
    api<{ alerts: AlertItem[] }>('/alerts/log', { from: toWibIso(from), level: 'critical', limit: '200' }),
  ])
  const today = daily?.at(-1)
  return png(
    <DailyCard
      points={history?.points ?? []}
      now={now}
      panelWh={today?.panel_wh ?? 0}
      loadWh={today?.load_wh ?? 0}
      battMin={today?.battery_vmin ?? null}
      expectedWh={weather?.expected_wh_today ?? null}
      coverage={today?.coverage ?? 0}
      alerts={{ warning: warn?.alerts.length ?? 0, critical: crit?.alerts.length ?? 0 }}
    />,
  )
}

const keyOk = (given: string | undefined) => {
  const a = Buffer.from(given ?? '')
  const b = Buffer.from(SERVICE_KEY)
  return a.length === b.length && timingSafeEqual(a, b)
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://renderer')
  if (url.pathname === '/health') return res.writeHead(200).end('ok')
  if (!keyOk(req.headers['x-service-key'] as string | undefined)) return res.writeHead(401).end('Akses ditolak')
  try {
    let body: Buffer | null = null
    if (url.pathname === '/status.png') body = await statusPng()
    else if (url.pathname === '/alert.png') body = await statusPng(url.searchParams.get('id') ?? undefined)
    else if (url.pathname === '/daily.png') body = await dailyPng()
    else return res.writeHead(404).end('Tidak ditemukan')
    if (!body) return res.writeHead(404).end('Belum ada data')
    res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' }).end(body)
  } catch (e) {
    console.error('[renderer]', e)
    res.writeHead(502).end('Gagal membuat gambar')
  }
}).listen(PORT, () => console.log(`[renderer] siap di :${PORT}`))
