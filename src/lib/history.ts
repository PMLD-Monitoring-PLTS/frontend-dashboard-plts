import type { HistoryPoint } from '../api/types'
import { HOUR, DAY, MINUTE } from './time'

export type HistoryInterval = 'raw' | '5m' | '10m' | '1h' | '1d'

/** Batas titik per permintaan; backend mengirim titik terbaru dan menandai `truncated` bila lebih. */
export const HISTORY_LIMIT = 1000

// Perangkat mengirim tiap 60 detik, jadi "raw" setara satu titik per menit.
export const INTERVAL_MS: Record<HistoryInterval, number> = {
  raw: MINUTE,
  '5m': 5 * MINUTE,
  '10m': 10 * MINUTE,
  '1h': HOUR,
  '1d': DAY,
}

export const INTERVAL_LABEL: Record<HistoryInterval, string> = {
  raw: 'data mentah per menit',
  '5m': 'rata-rata 5 menit',
  '10m': 'rata-rata 10 menit',
  '1h': 'rata-rata 1 jam',
  '1d': 'rata-rata harian',
}

/** Interval terkecil yang menjaga jumlah titik yang diharapkan ≤ 1000. */
export function pickInterval(rangeMs: number): HistoryInterval {
  if (rangeMs <= 6 * HOUR) return 'raw'
  if (rangeMs <= DAY) return '5m'
  if (rangeMs <= 3 * DAY) return '10m'
  if (rangeMs <= 31 * DAY) return '1h'
  return '1d'
}

export const expectedPoints = (rangeMs: number, interval: HistoryInterval) =>
  Math.ceil(rangeMs / INTERVAL_MS[interval])

export const isTruncated = (count: number, limit = HISTORY_LIMIT) => count >= limit

export type Series = { time: number; value: number | null }[]

/**
 * Ubah titik menjadi deret untuk grafik. Kalau jarak antartitik > 2× interval,
 * sisipkan null supaya garis putus dan tidak diinterpolasi melewati masa offline.
 */
export function toSeries(
  points: HistoryPoint[],
  intervalMs: number,
  pick: (p: HistoryPoint) => number,
): Series {
  const out: Series = []
  let prev: number | null = null
  for (const p of points) {
    const t = new Date(p.timestamp).getTime()
    if (prev !== null && t - prev > 2 * intervalMs) out.push({ time: prev + intervalMs, value: null })
    out.push({ time: t, value: pick(p) })
    prev = t
  }
  return out
}

/**
 * Energi (Wh) dari daya rata-rata per bucket: Σ W × durasi bucket (jam).
 * Bucket yang hilang tidak dijembatani, jadi hasilnya batas bawah saat cakupan < 100 %.
 */
export function energyWh(points: HistoryPoint[], intervalMs: number, pick: (p: HistoryPoint) => number): number {
  const hours = intervalMs / HOUR
  return points.reduce((sum, p) => sum + pick(p) * hours, 0)
}

/** Persentase bucket yang ada dibanding yang diharapkan pada rentang [from, to). */
export function coverage(count: number, fromMs: number, toMs: number, intervalMs: number): number {
  const expected = Math.max(1, Math.ceil((toMs - fromMs) / intervalMs))
  return Math.min(100, (count / expected) * 100)
}
