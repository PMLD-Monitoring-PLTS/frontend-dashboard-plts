import { DAY, HOUR, startOfWibDay, wibDayKey } from './time'

export type PresetId = '6h' | 'today' | 'yesterday' | '24h' | '7d' | '30d'

export const PRESETS: { id: PresetId; label: string }[] = [
  { id: '6h', label: '6 jam' },
  { id: 'today', label: 'Hari ini' },
  { id: 'yesterday', label: 'Kemarin' },
  { id: '24h', label: '24 jam' },
  { id: '7d', label: '7 hari' },
  { id: '30d', label: '30 hari' },
]

export type Range = { from: Date; to: Date }

/** Spesifikasi rentang; `live` berarti berakhir di "sekarang" dan dihitung ulang setiap fetch. */
export type RangeSpec = { key: string; live: boolean; resolve: (now: Date) => Range }

export function presetRange(id: PresetId, now = new Date()): RangeSpec {
  const rolling = (ms: number): RangeSpec => ({
    key: id,
    live: true,
    resolve: (now) => ({ from: new Date(now.getTime() - ms), to: now }),
  })
  switch (id) {
    case '6h':
      return rolling(6 * HOUR)
    case '24h':
      return rolling(DAY)
    case 'today':
      return { key: id, live: true, resolve: (now) => ({ from: startOfWibDay(now), to: now }) }
    case 'yesterday':
      return {
        // Kunci memuat tanggal supaya cache "kemarin" berganti saat hari berganti.
        key: `${id}:${wibDayKey(now)}`,
        live: false,
        resolve: (now) => {
          const today = startOfWibDay(now)
          return { from: new Date(today.getTime() - DAY), to: today }
        },
      }
    // 7 dan 30 hari dimulai dari tengah malam WIB supaya rekap harian berisi hari utuh.
    case '7d':
      return { key: id, live: true, resolve: (now) => ({ from: new Date(startOfWibDay(now).getTime() - 6 * DAY), to: now }) }
    case '30d':
      return { key: id, live: true, resolve: (now) => ({ from: new Date(startOfWibDay(now).getTime() - 29 * DAY), to: now }) }
  }
}

export function customRange(from: Date, to: Date, now = new Date()): RangeSpec {
  const end = to.getTime() > now.getTime() ? now : to
  return { key: `custom:${from.getTime()}:${end.getTime()}`, live: false, resolve: () => ({ from, to: end }) }
}
