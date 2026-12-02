import { z } from 'zod'
import type { ThresholdsConfig } from '../api/types'
import { parseDecimal } from './format'

export const FIELDS = [
  { name: 'vWarn', label: 'Tegangan rendah, peringatan', unit: 'V', group: 'low-v' },
  { name: 'vCrit', label: 'Tegangan rendah, kritis', unit: 'V', group: 'low-v' },
  { name: 'vHighWarn', label: 'Tegangan tinggi, peringatan', unit: 'V', group: 'high-v' },
  { name: 'vHighCrit', label: 'Tegangan tinggi, kritis', unit: 'V', group: 'high-v' },
  { name: 'iWarn', label: 'Arus discharge, peringatan', unit: 'mA', group: 'discharge' },
  { name: 'iCrit', label: 'Arus discharge, kritis', unit: 'mA', group: 'discharge' },
  { name: 'lWarn', label: 'Arus beban, peringatan', unit: 'mA', group: 'load' },
  { name: 'lCrit', label: 'Arus beban, kritis', unit: 'mA', group: 'load' },
] as const

export type FieldName = (typeof FIELDS)[number]['name']

export const FIELD_LABEL = Object.fromEntries(FIELDS.map((f) => [f.name, f.label])) as Record<FieldName, string>

export const THRESHOLD_DEFAULTS: Record<FieldName, string> = {
  vWarn: '12',
  vCrit: '11,5',
  vHighWarn: '14,6',
  vHighCrit: '15',
  iWarn: '-1500',
  iCrit: '-3000',
  lWarn: '2000',
  lCrit: '3000',
}

const decimal = (label: string) =>
  z.string().trim().min(1, `Isi ${label.toLowerCase()}`).refine((v) => parseDecimal(v) !== null, `${label} harus berupa angka, misalnya 12,5`)

/** Aturan sama dengan backend: untuk batas bawah critical < warning, untuk batas atas critical > warning. */
export const thresholdSchema = z
  .object(Object.fromEntries(FIELDS.map((f) => [f.name, decimal(f.label)])) as Record<FieldName, ReturnType<typeof decimal>>)
  .superRefine((v, ctx) => {
    const n = Object.fromEntries(FIELDS.map((f) => [f.name, parseDecimal(v[f.name])])) as Record<FieldName, number | null>
    const issue = (path: FieldName, message: string) => ctx.addIssue({ code: 'custom', path: [path], message })

    for (const k of ['vWarn', 'vCrit', 'vHighWarn', 'vHighCrit'] as const) {
      const x = n[k]
      if (x !== null && (x < 9 || x > 16)) issue(k, `${FIELD_LABEL[k]} harus antara 9 dan 16 V`)
    }
    for (const k of ['iWarn', 'iCrit'] as const) {
      const x = n[k]
      if (x !== null && x > 0) issue(k, `${FIELD_LABEL[k]} harus 0 atau negatif, misalnya -1500 mA`)
    }
    for (const k of ['lWarn', 'lCrit'] as const) {
      const x = n[k]
      if (x !== null && x <= 0) issue(k, `${FIELD_LABEL[k]} harus lebih dari 0 mA`)
    }
    const lower = (crit: FieldName, warn: FieldName, msg: string) => {
      if (n[warn] !== null && n[crit] !== null && n[crit]! >= n[warn]!) issue(crit, `${msg} (${v[warn]})`)
    }
    const upper = (crit: FieldName, warn: FieldName, msg: string) => {
      if (n[warn] !== null && n[crit] !== null && n[crit]! <= n[warn]!) issue(crit, `${msg} (${v[warn]})`)
    }
    lower('vCrit', 'vWarn', 'Batas kritis tegangan rendah harus lebih kecil dari batas peringatan')
    lower('iCrit', 'iWarn', 'Batas kritis arus discharge harus lebih negatif dari batas peringatan')
    upper('vHighCrit', 'vHighWarn', 'Batas kritis tegangan tinggi harus lebih besar dari batas peringatan')
    upper('lCrit', 'lWarn', 'Batas kritis arus beban harus lebih besar dari batas peringatan')
    if (n.vWarn !== null && n.vHighWarn !== null && n.vWarn >= n.vHighWarn)
      issue('vHighWarn', 'Batas tegangan tinggi harus di atas batas tegangan rendah')
  })

export type ThresholdValues = z.infer<typeof thresholdSchema>

export function toConfig(v: ThresholdValues, version?: string | null): ThresholdsConfig {
  const num = (s: string) => parseDecimal(s)!
  return {
    baterai: {
      voltage_low: { warning: num(v.vWarn), critical: num(v.vCrit) },
      discharge_current: { warning: num(v.iWarn), critical: num(v.iCrit) },
      voltage_high: { warning: num(v.vHighWarn), critical: num(v.vHighCrit) },
    },
    beban: { current_high: { warning: num(v.lWarn), critical: num(v.lCrit) } },
    version: version ?? null,
  }
}

const show = (n: number | undefined) => (n === undefined ? '' : String(n).replace('.', ','))

export function fromConfig(c: ThresholdsConfig): ThresholdValues {
  return {
    vWarn: show(c.baterai.voltage_low.warning),
    vCrit: show(c.baterai.voltage_low.critical),
    vHighWarn: show(c.baterai.voltage_high?.warning),
    vHighCrit: show(c.baterai.voltage_high?.critical),
    iWarn: show(c.baterai.discharge_current.warning),
    iCrit: show(c.baterai.discharge_current.critical),
    lWarn: show(c.beban?.current_high.warning),
    lCrit: show(c.beban?.current_high.critical),
  }
}
