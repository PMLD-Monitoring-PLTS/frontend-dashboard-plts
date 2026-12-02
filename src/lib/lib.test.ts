import { describe, expect, it } from 'vitest'
import type { AlertItem, HistoryPoint } from '../api/types'
import { mergeAlertPage } from './alerts'
import { deriveDataState } from './dataState'
import { formatCurrent, formatDateTime, formatEnergy, formatNumber, formatRelative, parseDecimal } from './format'
import {
  coverage,
  energyWh,
  expectedPoints,
  HISTORY_LIMIT,
  INTERVAL_MS,
  isTruncated,
  pickInterval,
  toSeries,
} from './history'
import { DAY, HOUR, MINUTE, fromWibInputValue, startOfWibDay, toWibIso, wibDayKey } from './time'

const point = (timestamp: string, panelW = 10, loadW = 2, battV = 12.8): HistoryPoint => ({
  timestamp,
  panel: { voltage: 14, current: 700, power: panelW },
  beban: { voltage: 5, current: 400, power: loadW },
  baterai: { voltage: battV, current: -100, power: -1.3 },
})

describe('time (WIB)', () => {
  it('menulis ISO dengan offset +07:00', () => {
    expect(toWibIso(new Date('2026-12-01T17:30:00Z'))).toBe('2026-12-02T00:30:00+07:00')
  })
  it('batas hari mengikuti tengah malam WIB, bukan UTC', () => {
    const d = new Date('2026-12-01T18:00:00Z') // 2 Des 01.00 WIB
    expect(toWibIso(startOfWibDay(d))).toBe('2026-12-02T00:00:00+07:00')
    expect(wibDayKey(d)).toBe('2026-12-02')
  })
  it('membaca input datetime-local sebagai WIB', () => {
    expect(fromWibInputValue('2026-12-01T07:00')?.toISOString()).toBe('2026-12-01T00:00:00.000Z')
    expect(fromWibInputValue('bukan tanggal')).toBeNull()
  })
})

describe('format id-ID', () => {
  it('memakai koma desimal dan titik ribuan', () => {
    expect(formatNumber(1234.567, 2)).toBe('1.234,57')
  })
  it('arus < 1000 mA tetap mA, selebihnya A', () => {
    expect(formatCurrent(850.4)).toBe('850 mA')
    expect(formatCurrent(-1500)).toBe('-1,50 A')
  })
  it('energi berpindah ke kWh di atas 1000 Wh', () => {
    expect(formatEnergy(96.44)).toBe('96,4 Wh')
    expect(formatEnergy(1500)).toBe('1,50 kWh')
  })
  it('waktu ditampilkan dalam WIB apa pun zona browser', () => {
    expect(formatDateTime(new Date('2026-12-01T05:00:00Z'))).toMatch(/12\.00 WIB$/)
  })
  it('waktu relatif dan jam klien yang maju', () => {
    const now = new Date('2026-12-01T05:00:00Z')
    expect(formatRelative(new Date(now.getTime() - 5 * MINUTE), now)).toBe('5 menit yang lalu')
    expect(formatRelative(new Date(now.getTime() + MINUTE), now)).toBe('baru saja')
  })
  it('input desimal menerima koma maupun titik', () => {
    expect(parseDecimal('12,5')).toBe(12.5)
    expect(parseDecimal('12.5')).toBe(12.5)
    expect(parseDecimal('-1500')).toBe(-1500)
    expect(parseDecimal('12,5 V')).toBeNull()
  })
})

describe('history', () => {
  it('pemilih interval tidak pernah menghasilkan > 1000 titik yang diharapkan', () => {
    for (let range = MINUTE; range <= 900 * DAY; range += 37 * MINUTE + 13_000) {
      expect(expectedPoints(range, pickInterval(range))).toBeLessThanOrEqual(HISTORY_LIMIT)
    }
  })
  it('memakai tabel interval dari prompt', () => {
    expect(pickInterval(6 * HOUR)).toBe('raw')
    expect(pickInterval(DAY)).toBe('5m')
    expect(pickInterval(3 * DAY)).toBe('10m')
    expect(pickInterval(30 * DAY)).toBe('1h')
    expect(pickInterval(60 * DAY)).toBe('1d')
  })
  it('points.length === limit dianggap terpotong', () => {
    expect(isTruncated(1000)).toBe(true)
    expect(isTruncated(999)).toBe(false)
  })
  it('menyisipkan null pada celah > 2× interval, tidak pada jarak normal', () => {
    const pts = [
      point('2026-12-01T10:00:00+07:00'),
      point('2026-12-01T10:05:00+07:00'),
      point('2026-12-01T10:30:00+07:00'),
    ]
    const s = toSeries(pts, INTERVAL_MS['5m'], (p) => p.panel.power)
    expect(s.map((x) => x.value)).toEqual([10, 10, null, 10])
  })
  it('nilai 0 tetap nilai, bukan celah', () => {
    const pts = [point('2026-12-01T00:00:00+07:00', 0), point('2026-12-01T00:05:00+07:00', 0)]
    expect(toSeries(pts, INTERVAL_MS['5m'], (p) => p.panel.power).map((x) => x.value)).toEqual([0, 0])
  })
  it('energi Wh dan cakupan cocok dengan hitungan manual', () => {
    // 12 bucket 5 menit (1 jam) × 10 W = 10 Wh; dari 24 bucket yang diharapkan (2 jam) → 50 %
    const start = new Date('2026-12-01T00:00:00+07:00').getTime()
    const pts = Array.from({ length: 12 }, (_, i) => point(toWibIso(new Date(start + i * 5 * MINUTE))))
    expect(energyWh(pts, INTERVAL_MS['5m'], (p) => p.panel.power)).toBeCloseTo(10)
    expect(coverage(pts.length, start, start + 2 * HOUR, INTERVAL_MS['5m'])).toBe(50)
  })
})

describe('status data', () => {
  const now = new Date('2026-12-01T05:00:00Z')
  const base = { pending: false, unreachable: false, noData: false, deviceOnline: true, lastReading: now, now }
  it('server tidak terjangkau didahulukan dari perangkat offline', () => {
    expect(deriveDataState({ ...base, unreachable: true, deviceOnline: false })).toBe('unreachable')
  })
  it('belum ada data, offline, lama, segar', () => {
    expect(deriveDataState({ ...base, noData: true, lastReading: null })).toBe('no-data')
    expect(deriveDataState({ ...base, deviceOnline: false })).toBe('offline')
    expect(deriveDataState({ ...base, lastReading: new Date(now.getTime() - 121_000) })).toBe('stale')
    expect(deriveDataState(base)).toBe('fresh')
  })
})

describe('paginasi log alert', () => {
  const alert = (id: string): AlertItem => ({
    id,
    timestamp: '2026-12-01T10:00:00+07:00',
    level: 'warning',
    metric: 'baterai.voltage',
    value: 11.9,
    threshold: 12,
    message: '',
    state: 'resolved',
    delivered_to_telegram: false,
  })
  it('menyambung halaman memakai cursor dan membuang duplikat', () => {
    let s = mergeAlertPage({ items: [], cursor: null }, [alert('a5'), alert('a4')], 'a4')
    s = mergeAlertPage(s, [alert('a4'), alert('a3')], null)
    expect(s.items.map((a) => a.id)).toEqual(['a5', 'a4', 'a3'])
    expect(s.cursor).toBeNull()
  })
})
