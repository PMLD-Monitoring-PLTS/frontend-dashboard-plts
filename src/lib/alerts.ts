import type { AlertItem } from '../api/types'

export const ALERT_PAGE_SIZE = 50

/** `cursor` null berarti tidak ada halaman yang lebih lama. */
export type AlertPageState = { items: AlertItem[]; cursor: string | null }

/** Backend memberi `next_cursor` (id terakhir); duplikat tetap dibuang untuk berjaga-jaga. */
export function mergeAlertPage(state: AlertPageState, page: AlertItem[], nextCursor: string | null): AlertPageState {
  const seen = new Set(state.items.map((a) => a.id))
  return { items: [...state.items, ...page.filter((a) => !seen.has(a.id))], cursor: nextCursor }
}

export const METRIC_LABEL: Record<string, string> = {
  'baterai.voltage': 'Tegangan baterai rendah',
  'baterai.voltage_high': 'Tegangan baterai tinggi',
  'baterai.discharge_current': 'Arus discharge baterai',
  'beban.current': 'Arus beban',
  'device.offline': 'Perangkat offline',
}

export const LEVEL_LABEL = { warning: 'Peringatan', critical: 'Kritis' } as const
