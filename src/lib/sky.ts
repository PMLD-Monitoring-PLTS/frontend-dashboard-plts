import { DAY, MINUTE } from './time'

export type Condition = 'clear' | 'partly_cloudy' | 'overcast' | 'fog' | 'drizzle' | 'rain' | 'storm'
export type Phase = 'night' | 'dawn' | 'day' | 'dusk'

export const CONDITION_LABEL: Record<Condition, string> = {
  clear: 'Cerah',
  partly_cloudy: 'Berawan sebagian',
  overcast: 'Mendung',
  fog: 'Berkabut',
  drizzle: 'Gerimis',
  rain: 'Hujan',
  storm: 'Hujan badai petir',
}

export const isCondition = (c: string): c is Condition => c in CONDITION_LABEL

/** Fajar/senja: 30 menit sebelum terbit sampai 45 menit sesudahnya (dan sebaliknya untuk terbenam). */
export function skyPhase(now: Date, sunrise: Date, sunset: Date): Phase {
  const t = now.getTime()
  if (t >= sunrise.getTime() - 30 * MINUTE && t < sunrise.getTime() + 45 * MINUTE) return 'dawn'
  if (t >= sunset.getTime() - 45 * MINUTE && t < sunset.getTime() + 30 * MINUTE) return 'dusk'
  if (t >= sunrise.getTime() && t < sunset.getTime()) return 'day'
  return 'night'
}

/**
 * Posisi benda langit di busur 0..1 (kiri = timur, kanan = barat).
 * Siang: matahari dari terbit ke terbenam. Malam: bulan dari terbenam ke terbit berikutnya.
 */
export function arcPosition(now: Date, sunrise: Date, sunset: Date): { body: 'sun' | 'moon'; f: number } {
  const t = now.getTime()
  const rise = sunrise.getTime()
  const set = sunset.getTime()
  if (t >= rise && t <= set) return { body: 'sun', f: (t - rise) / (set - rise) }
  const nightLen = DAY - (set - rise)
  const since = t > set ? t - set : t - (set - DAY)
  return { body: 'moon', f: Math.min(1, Math.max(0, since / nightLen)) }
}

/** 0–5 awan dari persentase tutupan. */
export const cloudCount = (cover: number) => Math.max(0, Math.min(5, Math.round(cover / 20)))

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [hex(a), hex(b)]
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('')}`
}

const CLEAR: Record<Phase, [string, string]> = {
  day: ['#6fa6dc', '#cfe3f2'],
  dawn: ['#7f9cc9', '#f2c79b'],
  dusk: ['#5d6fa3', '#e8a77f'],
  night: ['#0f1a2e', '#26324a'],
}
const GLOOMY: Record<Phase, [string, string]> = {
  day: ['#7d8893', '#c3c9ce'],
  dawn: ['#7a8290', '#c9b8a6'],
  dusk: ['#5f6575', '#a99486'],
  night: ['#1a1f27', '#2c323b'],
}

/** Seberapa "suram" langit: tutupan awan, ditambah hujan atau kabut. */
export function gloom(condition: Condition, cover: number): number {
  const wet = condition === 'storm' ? 1 : condition === 'rain' ? 0.85 : condition === 'drizzle' || condition === 'fog' ? 0.65 : 0
  return Math.max(wet, Math.min(1, cover / 100) * 0.8)
}

export function skyColors(phase: Phase, g: number): [string, string] {
  return [mix(CLEAR[phase][0], GLOOMY[phase][0], g), mix(CLEAR[phase][1], GLOOMY[phase][1], g)]
}
