import { describe, expect, it } from 'vitest'
import type { RealtimeData } from '../api/types'
import { flows, flowSentence } from './flow'

const reading = (panelW: number, loadW: number, battMa: number, battW: number) =>
  ({
    panel: { voltage: 14, current: 0, power: panelW },
    beban: { voltage: 5, current: 0, power: loadW },
    baterai: { voltage: 12.5, current: battMa, power: battW },
  }) as RealtimeData

describe('kalimat aliran energi', () => {
  it('malam: aki menyuplai beban', () => {
    expect(flowSentence(flows(reading(0, 3.57, -339, -4.09)))).toBe('Aki menyuplai beban 3,57 W. Panel tidak menghasilkan daya.')
  })
  it('siang cerah: panel ke beban dan aki', () => {
    expect(flowSentence(flows(reading(13.2, 2.1, 800, 10.1)))).toBe('Panel menghasilkan 13,20 W: 2,10 W untuk beban, sisanya mengisi aki 10,10 W.')
  })
  it('mendung: panel kurang, aki menutup kekurangan', () => {
    expect(flowSentence(flows(reading(1.5, 3.6, -250, -3.0)))).toContain('Kekurangannya diambil dari aki (3,00 W)')
  })
  it('aki penuh: arus kecil dianggap diam', () => {
    const f = flows(reading(2.4, 2.1, 20, 0.3))
    expect(f.battery).toBe('idle')
    expect(flowSentence(f)).toBe('Panel 2,40 W menutup kebutuhan beban 2,10 W. Aki tidak mengisi maupun mengosong.')
  })
})
