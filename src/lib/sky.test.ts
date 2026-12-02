import { describe, expect, it } from 'vitest'
import { arcPosition, cloudCount, gloom, mix, skyPhase } from './sky'

const at = (hm: string) => new Date(`2026-12-01T${hm}:00+07:00`)
const rise = at('05:11')
const set = at('17:43')

describe('langit', () => {
  it('fase mengikuti jam terbit dan terbenam', () => {
    expect(skyPhase(at('03:00'), rise, set)).toBe('night')
    expect(skyPhase(at('05:20'), rise, set)).toBe('dawn')
    expect(skyPhase(at('12:00'), rise, set)).toBe('day')
    expect(skyPhase(at('17:30'), rise, set)).toBe('dusk')
    expect(skyPhase(at('22:00'), rise, set)).toBe('night')
  })
  it('matahari bergerak dari timur ke barat, bulan di malam hari', () => {
    expect(arcPosition(rise, rise, set)).toEqual({ body: 'sun', f: 0 })
    expect(arcPosition(at('11:27'), rise, set).f).toBeCloseTo(0.5, 1)
    const night = arcPosition(at('23:27'), rise, set)
    expect(night.body).toBe('moon')
    expect(night.f).toBeCloseTo(0.5, 1)
    // Lewat tengah malam tetap dihitung dari terbenam kemarin
    expect(arcPosition(at('03:00'), rise, set).f).toBeGreaterThan(0.7)
  })
  it('awan dan kesuraman', () => {
    expect(cloudCount(0)).toBe(0)
    expect(cloudCount(88)).toBe(4)
    expect(gloom('storm', 10)).toBe(1)
    expect(gloom('clear', 0)).toBe(0)
  })
  it('mencampur warna hex', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080')
  })
})
