import type { SystemStatus } from '../api/types'
import type { BatteryChemistry } from './prefs'

/** Di bawah ambang ini baterai dianggap diam, satu-satunya kondisi tegangan bisa dibaca sebagai SoC. */
export const REST_CURRENT_MA = 100

export type BatteryDirection = 'charging' | 'discharging' | 'idle'

export function batteryDirection(currentMa: number): BatteryDirection {
  if (Math.abs(currentMa) < REST_CURRENT_MA) return 'idle'
  return currentMa > 0 ? 'charging' : 'discharging'
}

export const DIRECTION_LABEL: Record<BatteryDirection, string> = {
  charging: 'Mengisi',
  discharging: 'Mengosongkan',
  idle: 'Diam',
}

export type SocBand = 'high' | 'mid' | 'low'
export const SOC_LABEL: Record<SocBand, string> = { high: 'Tinggi', mid: 'Sedang', low: 'Rendah' }

const SOC_TABLE: Record<Exclude<BatteryChemistry, 'unknown'>, { high: number; mid: number }> = {
  'lead-acid': { high: 12.6, mid: 12.2 },
  lifepo4: { high: 13.3, mid: 13.0 },
}

export type SocEstimate =
  | { kind: 'unknown-chemistry' }
  | { kind: 'not-resting'; direction: Exclude<BatteryDirection, 'idle'> }
  | { kind: 'band'; band: SocBand }

/** Pita "perkiraan" dari tegangan; persen SoC sengaja tidak pernah dihitung. */
export function estimateSoc(chemistry: BatteryChemistry, voltage: number, currentMa: number): SocEstimate {
  if (chemistry === 'unknown') return { kind: 'unknown-chemistry' }
  const dir = batteryDirection(currentMa)
  if (dir !== 'idle') return { kind: 'not-resting', direction: dir }
  const t = SOC_TABLE[chemistry]
  return { kind: 'band', band: voltage >= t.high ? 'high' : voltage >= t.mid ? 'mid' : 'low' }
}

export const STATUS_LABEL: Record<SystemStatus, string> = { normal: 'Normal', warning: 'Peringatan', critical: 'Kritis' }
