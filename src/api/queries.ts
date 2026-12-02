import { useQuery } from '@tanstack/react-query'
import { usePrefs } from '../lib/prefs'
import type { HistoryInterval } from '../lib/history'
import type { RangeSpec } from '../lib/ranges'
import { ApiError } from './client'
import { getAlertLog, getDaily, getHistory, getLatest, getMe, getSystemStatus, getThresholds, getWeather } from './endpoints'

const ERROR_POLL_MS = 120_000

/** Polling live: berhenti saat tab tersembunyi atau dijeda, melambat saat error. */
function useLivePolling() {
  const { pollMs, paused } = usePrefs()
  return {
    refetchInterval: (q: { state: { status: string } }) => (paused ? false : q.state.status === 'error' ? ERROR_POLL_MS : pollMs),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: !paused,
    staleTime: pollMs - 5_000,
  } as const
}

/** Jangan retry 4xx; retry default (3× backoff) untuk jaringan/5xx. */
export const retry = (count: number, error: unknown) =>
  !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 3

export function useLatest() {
  return useQuery({ queryKey: ['latest'], queryFn: ({ signal }) => getLatest(signal), ...useLivePolling() })
}

export function useSystemStatus() {
  return useQuery({ queryKey: ['system-status'], queryFn: ({ signal }) => getSystemStatus(signal), ...useLivePolling() })
}

export function useRecentAlerts(limit = 5) {
  return useQuery({
    queryKey: ['alerts', 'recent', limit],
    queryFn: async ({ signal }) => (await getAlertLog({ limit }, signal)).alerts,
    ...useLivePolling(),
  })
}

/** Alert kritis terbaru, untuk memunculkan ulang banner yang sudah ditutup bila ada kejadian baru. */
export function useLatestCritical() {
  return useQuery({
    queryKey: ['alerts', 'latest-critical'],
    queryFn: async ({ signal }) => (await getAlertLog({ level: 'critical', limit: 1 }, signal)).alerts[0] ?? null,
    ...useLivePolling(),
  })
}

/** Jumlah alert per level sejak tengah malam WIB (dibatasi 200, batas maksimum backend). */
export function useTodayAlertCounts(from: Date) {
  const key = from.getTime()
  const live = useLivePolling()
  const warning = useQuery({
    queryKey: ['alerts', 'count', 'warning', key],
    queryFn: async ({ signal }) => (await getAlertLog({ from, level: 'warning', limit: 200 }, signal)).alerts,
    ...live,
  })
  const critical = useQuery({
    queryKey: ['alerts', 'count', 'critical', key],
    queryFn: async ({ signal }) => (await getAlertLog({ from, level: 'critical', limit: 200 }, signal)).alerts,
    ...live,
  })
  return { warning, critical }
}

export function useThresholds() {
  return useQuery({ queryKey: ['thresholds'], queryFn: ({ signal }) => getThresholds(signal), staleTime: 60_000 })
}

/**
 * Rentang yang berakhir "sekarang" di-refetch tiap 5 menit dan dihitung ulang saat fetch;
 * rentang masa lalu tidak berubah lagi, jadi tidak di-polling.
 */
export function useHistory(spec: RangeSpec, interval: HistoryInterval) {
  const { paused } = usePrefs()
  return useQuery({
    queryKey: ['history', spec.key, interval],
    queryFn: async ({ signal }) => {
      const { from, to } = spec.resolve(new Date())
      return { ...(await getHistory(from, to, interval, signal)), range: { from, to } }
    },
    staleTime: spec.live ? 4 * 60_000 : Infinity,
    refetchInterval: spec.live && !paused ? 5 * 60_000 : false,
    refetchIntervalInBackground: false,
  })
}

export function useMe() {
  return useQuery({ queryKey: ['me'], queryFn: ({ signal }) => getMe(signal), staleTime: Infinity })
}

export function useDaily(from: Date, to: Date, enabled: boolean) {
  return useQuery({
    queryKey: ['daily', from.getTime(), to.getTime()],
    queryFn: ({ signal }) => getDaily(from, to, signal),
    enabled,
    staleTime: 4 * 60_000,
  })
}

/** Cuaca berubah per 15 menit di sumbernya; backend juga menyimpan cache 10 menit. */
export function useWeather() {
  return useQuery({
    queryKey: ['weather'],
    queryFn: ({ signal }) => getWeather(signal),
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000,
    refetchIntervalInBackground: false,
  })
}
