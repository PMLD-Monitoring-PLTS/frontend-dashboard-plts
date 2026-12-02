import { describe, expect, it } from 'vitest'
import { batteryDirection, estimateSoc } from './battery'
import { sunTimes } from './sun'
import { toWibIso } from './time'

describe('sunTimes (Yogyakarta)', () => {
  it('tengah hari matahari dan panjang siang masuk akal untuk 1 Des 2026', () => {
    // Tengah hari = 12.00 − (110,36° − 105°)/15 jam − equation of time (~11 menit awal Desember) ≈ 11.28 WIB.
    // Panjang siang di lintang 7,8° LS pada bulan Desember sekitar 12 jam 40 menit.
    const { sunrise, sunset } = sunTimes(new Date('2026-12-01T12:00:00+07:00'))
    const noon = new Date((sunrise.getTime() + sunset.getTime()) / 2)
    expect(toWibIso(noon).slice(11, 16)).toMatch(/^11:2[5-9]|11:3[01]/)
    const dayMinutes = (sunset.getTime() - sunrise.getTime()) / 60_000
    expect(dayMinutes).toBeGreaterThan(12 * 60 + 30)
    expect(dayMinutes).toBeLessThan(12 * 60 + 50)
  })
})

describe('baterai', () => {
  it('arah dari tanda arus, |I| < 100 mA dianggap diam', () => {
    expect(batteryDirection(-640)).toBe('discharging')
    expect(batteryDirection(250)).toBe('charging')
    expect(batteryDirection(-99)).toBe('idle')
  })
  it('pita SoC hanya saat kimia diketahui dan baterai diam', () => {
    expect(estimateSoc('unknown', 12.7, 0)).toEqual({ kind: 'unknown-chemistry' })
    expect(estimateSoc('lead-acid', 12.7, -500)).toEqual({ kind: 'not-resting', direction: 'discharging' })
    expect(estimateSoc('lead-acid', 12.7, 50)).toEqual({ kind: 'band', band: 'high' })
    expect(estimateSoc('lifepo4', 13.1, 0)).toEqual({ kind: 'band', band: 'mid' })
    expect(estimateSoc('lifepo4', 12.9, 0)).toEqual({ kind: 'band', band: 'low' })
  })
})
