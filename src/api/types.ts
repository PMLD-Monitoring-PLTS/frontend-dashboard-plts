import type { components } from './schema'

type S = components['schemas']

export type ElectricalReading = S['ElectricalReading']
export type RealtimeData = S['RealtimeData']
export type HistoryPoint = S['HistoryPoint']
export type HistoryData = S['HistoryData']
export type SystemStatusData = S['SystemStatusData']
export type ThresholdsConfig = S['ThresholdsConfig']
// acknowledged_via: ditandai dari dashboard atau Telegram (belum ada di schema hasil generate)
export type AlertItem = S['AlertItem'] & { acknowledged_via?: 'web' | 'telegram' | null }
export type SystemStatus = S['SystemStatusEnum']
export type WeatherData = S['WeatherData']
