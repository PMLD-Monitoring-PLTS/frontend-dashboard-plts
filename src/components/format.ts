import { formatCurrent, formatNumber, formatVoltage } from '../lib/format'

/** Nilai alert dengan satuan sesuai metriknya (tegangan dalam V, arus discharge dalam mA). */
export function formatAlertValue(metric: string, value: number): string {
  if (metric === 'device.offline') return `${formatNumber(value, 0)} menit`
  return metric.startsWith('baterai.voltage') ? formatVoltage(value) : formatCurrent(value)
}
