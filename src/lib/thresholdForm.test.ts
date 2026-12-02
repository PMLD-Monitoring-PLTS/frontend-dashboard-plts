import { describe, expect, it } from 'vitest'
import { fromConfig, thresholdSchema, toConfig, THRESHOLD_DEFAULTS } from './thresholdForm'

const issues = (v: Record<string, string>) => {
  const r = thresholdSchema.safeParse(v)
  return r.success ? [] : r.error.issues.map((i) => i.path[0])
}

describe('form ambang', () => {
  it('menerima default dan koma desimal', () => {
    expect(issues(THRESHOLD_DEFAULTS)).toEqual([])
    expect(toConfig(thresholdSchema.parse(THRESHOLD_DEFAULTS)).baterai.voltage_low.critical).toBe(11.5)
  })
  it('batas bawah: critical harus < warning', () => {
    expect(issues({ ...THRESHOLD_DEFAULTS, vCrit: '12' })).toEqual(['vCrit'])
    expect(issues({ ...THRESHOLD_DEFAULTS, iCrit: '-1000' })).toEqual(['iCrit'])
  })
  it('batas atas: critical harus > warning', () => {
    expect(issues({ ...THRESHOLD_DEFAULTS, vHighCrit: '14,5' })).toEqual(['vHighCrit'])
    expect(issues({ ...THRESHOLD_DEFAULTS, lCrit: '1500' })).toEqual(['lCrit'])
  })
  it('menolak nilai di luar rentang fisik dan tegangan tinggi di bawah rendah', () => {
    expect(issues({ ...THRESHOLD_DEFAULTS, vWarn: '17' })).toContain('vWarn')
    expect(issues({ ...THRESHOLD_DEFAULTS, iWarn: '500' })).toContain('iWarn')
    expect(issues({ ...THRESHOLD_DEFAULTS, vHighWarn: '11,9', vHighCrit: '12,5' })).toContain('vHighWarn')
  })
  it('round-trip dari config backend dan membawa version', () => {
    const c = {
      baterai: {
        voltage_low: { warning: 12.2, critical: 11.8 },
        discharge_current: { warning: -1500, critical: -3000 },
        voltage_high: { warning: 14.6, critical: 15 },
      },
      beban: { current_high: { warning: 2000, critical: 3000 } },
      version: 'v1',
    }
    expect(toConfig(thresholdSchema.parse(fromConfig(c)), 'v1')).toEqual(c)
  })
})
