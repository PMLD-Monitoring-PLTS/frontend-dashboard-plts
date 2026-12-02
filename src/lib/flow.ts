import type { RealtimeData } from '../api/types'
import { REST_CURRENT_MA } from './battery'
import { formatPower } from './format'

const ACTIVE_W = 0.05

export type Flows = {
  panelW: number
  loadW: number
  /** + mengisi, − mengosongkan, 0 diam (|arus| < 100 mA) */
  batteryW: number
  panelActive: boolean
  loadActive: boolean
  battery: 'charging' | 'discharging' | 'idle'
}

export function flows(d: RealtimeData): Flows {
  const battery =
    d.baterai.current >= REST_CURRENT_MA ? 'charging' : d.baterai.current <= -REST_CURRENT_MA ? 'discharging' : 'idle'
  return {
    panelW: d.panel.power,
    loadW: d.beban.power,
    batteryW: battery === 'idle' ? 0 : d.baterai.power,
    panelActive: d.panel.power > ACTIVE_W,
    loadActive: d.beban.power > ACTIVE_W,
    battery,
  }
}

/** Satu kalimat yang menjelaskan apa yang sedang terjadi, untuk pembaca yang tidak mau membaca 9 angka. */
export function flowSentence(f: Flows): string {
  const P = formatPower(f.panelW)
  const L = formatPower(f.loadW)
  const B = formatPower(Math.abs(f.batteryW))
  if (!f.panelActive && !f.loadActive) return 'Tidak ada aliran daya. Panel tidak menghasilkan daya dan beban mati.'
  if (!f.panelActive) return `Aki menyuplai beban ${L}. Panel tidak menghasilkan daya.`
  if (!f.loadActive)
    return f.battery === 'charging' ? `Beban mati. Panel mengisi aki ${B}.` : `Panel menghasilkan ${P}, beban mati, aki penuh atau diam.`
  if (f.battery === 'charging') return `Panel menghasilkan ${P}: ${L} untuk beban, sisanya mengisi aki ${B}.`
  if (f.battery === 'discharging') return `Panel ${P} belum cukup untuk beban ${L}. Kekurangannya diambil dari aki (${B}).`
  return `Panel ${P} menutup kebutuhan beban ${L}. Aki tidak mengisi maupun mengosong.`
}

/** Tebal garis 2–7 px mengikuti daya (sistem ini 0–25 W). */
export const strokeFor = (w: number) => 2 + Math.min(5, Math.abs(w) / 4)
