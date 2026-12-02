import { DAY, startOfWibDay } from './time'

/** Lokasi PLTS (Yogyakarta), dipakai untuk pita siang hari di grafik "Hari ini". */
export const SITE = { lat: -7.8, lon: 110.36 }

const rad = Math.PI / 180

/**
 * Jam terbit dan terbenam (persamaan matahari NOAA yang disederhanakan) untuk hari WIB yang memuat `date`.
 * shortcut: perkiraan beberapa menit, cukup untuk pita visual; pakai library astronomi kalau butuh presisi.
 */
export function sunTimes(date: Date, site = SITE): { sunrise: Date; sunset: Date } {
  const dayStart = startOfWibDay(date)
  const noonUtc = dayStart.getTime() + 12 * 3_600_000
  const n = Math.round((noonUtc - Date.UTC(2000, 0, 1, 12)) / DAY)
  const jStar = n - site.lon / 360
  const m = (357.5291 + 0.98560028 * jStar) % 360
  const c = 1.9148 * Math.sin(m * rad) + 0.02 * Math.sin(2 * m * rad) + 0.0003 * Math.sin(3 * m * rad)
  const lambda = (m + c + 180 + 102.9372) % 360
  const jTransit = 2451545 + jStar + 0.0053 * Math.sin(m * rad) - 0.0069 * Math.sin(2 * lambda * rad)
  const decl = Math.asin(Math.sin(lambda * rad) * Math.sin(23.4397 * rad))
  const cosH =
    (Math.sin(-0.833 * rad) - Math.sin(site.lat * rad) * Math.sin(decl)) / (Math.cos(site.lat * rad) * Math.cos(decl))
  const h = Math.acos(cosH) / rad
  const toDate = (jd: number) => new Date((jd - 2440587.5) * DAY)
  return { sunrise: toDate(jTransit - h / 360), sunset: toDate(jTransit + h / 360) }
}
