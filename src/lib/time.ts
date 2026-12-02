// Indonesia (WIB) tidak memakai DST, jadi offset +07:00 selalu tetap.
export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000
export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

const pad = (n: number) => String(n).padStart(2, '0')

/** ISO 8601 dengan offset eksplisit +07:00, format yang diharapkan backend. */
export function toWibIso(date: Date): string {
  const w = new Date(date.getTime() + WIB_OFFSET_MS)
  return (
    `${w.getUTCFullYear()}-${pad(w.getUTCMonth() + 1)}-${pad(w.getUTCDate())}` +
    `T${pad(w.getUTCHours())}:${pad(w.getUTCMinutes())}:${pad(w.getUTCSeconds())}+07:00`
  )
}

/** Tengah malam WIB pada hari kalender WIB yang memuat `date`. */
export function startOfWibDay(date: Date): Date {
  const shifted = date.getTime() + WIB_OFFSET_MS
  return new Date(shifted - (shifted % DAY) - WIB_OFFSET_MS)
}

/** Kunci hari WIB "YYYY-MM-DD", dipakai untuk mengelompokkan rekap harian. */
export function wibDayKey(date: Date): string {
  return toWibIso(date).slice(0, 10)
}

/** Nilai untuk <input type="datetime-local"> dalam WIB, dan kebalikannya. */
export function toWibInputValue(date: Date): string {
  return toWibIso(date).slice(0, 16)
}

export function fromWibInputValue(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null
  const d = new Date(`${value}:00+07:00`)
  return Number.isNaN(d.getTime()) ? null : d
}
