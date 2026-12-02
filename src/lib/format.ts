import { MINUTE, HOUR, DAY } from './time'

const numberFormats = new Map<number, Intl.NumberFormat>()

/** Angka id-ID dengan jumlah desimal tetap supaya lebar teks tidak berubah saat polling. */
export function formatNumber(value: number, digits: number): string {
  let f = numberFormats.get(digits)
  if (!f) {
    f = new Intl.NumberFormat('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits })
    numberFormats.set(digits, f)
  }
  return f.format(value)
}

export const formatVoltage = (v: number) => `${formatNumber(v, 2)} V`
export const formatPower = (w: number) => `${formatNumber(w, 2)} W`
export const formatPercent = (p: number) => `${formatNumber(p, 0)} %`

/** Arus dari backend dalam mA; di atas 1000 mA ditampilkan dalam A. */
export function formatCurrent(mA: number): string {
  return Math.abs(mA) < 1000 ? `${formatNumber(mA, 0)} mA` : `${formatNumber(mA / 1000, 2)} A`
}

export function formatEnergy(wh: number): string {
  return Math.abs(wh) < 1000 ? `${formatNumber(wh, 1)} Wh` : `${formatNumber(wh / 1000, 2)} kWh`
}

const dateTimeFormat = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const timeFormat = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
})
const dateFormat = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

/** "1 Des 2026, 12.00 WIB" */
export const formatDateTime = (d: Date) => `${dateTimeFormat.format(d).replace(' pukul', ',')} WIB`
/** "12.00" */
export const formatTime = (d: Date) => timeFormat.format(d)
/** "Sen, 1 Des" */
export const formatDate = (d: Date) => dateFormat.format(d)

/** "baru saja", "3 menit yang lalu", ... dihitung dari timestamp pembacaan. */
export function formatRelative(from: Date, now: Date): string {
  const diff = now.getTime() - from.getTime()
  if (diff < MINUTE) return 'baru saja'
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)} menit yang lalu`
  if (diff < DAY) return `${Math.floor(diff / HOUR)} jam yang lalu`
  return `${Math.floor(diff / DAY)} hari yang lalu`
}

/** Input desimal yang menerima koma atau titik ("12,5" atau "12.5"). */
export function parseDecimal(input: string): number | null {
  const s = input.trim().replace(/\s/g, '')
  if (!/^-?\d+([.,]\d+)?$/.test(s)) return null
  return Number(s.replace(',', '.'))
}
