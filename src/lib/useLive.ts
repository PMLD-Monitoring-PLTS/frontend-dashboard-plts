import { useEffect, useState } from 'react'
import { ApiError } from '../api/client'
import { useLatest, useSystemStatus, useThresholds } from '../api/queries'
import { deriveDataState } from './dataState'

/** Jam lokal yang diperbarui berkala, supaya label "X yang lalu" tetap berjalan walau backend mati. */
export function useNow(intervalMs = 15_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}

const isUnreachable = (e: unknown) => e instanceof ApiError && e.unreachable

/** Data live + status data gabungan, dipakai header, banner, dan Ringkasan. */
export function useLive() {
  const latest = useLatest()
  const status = useSystemStatus()
  const thresholds = useThresholds()
  const localNow = useNow()
  // Koreksi jam klien memakai server_now: selisih jam HP/laptop tidak membuat "X yang lalu" atau status data salah.
  const skew = status.data?.server_now ? new Date(status.data.server_now).getTime() - status.dataUpdatedAt : 0
  const now = new Date(localNow.getTime() + skew)

  const lastSeen = latest.data?.last_updated ?? status.data?.ingest_last_seen ?? null
  const lastReading = lastSeen ? new Date(lastSeen) : null
  const state = deriveDataState({
    pending: latest.isPending && status.isPending,
    unreachable: isUnreachable(latest.error) || isUnreachable(status.error),
    noData: latest.data === null || status.data?.ingest_last_seen === null,
    deviceOnline: status.data?.device_online,
    lastReading,
    now,
  })
  const checkedAt = Math.max(latest.dataUpdatedAt, status.dataUpdatedAt)

  return {
    latest,
    status,
    thresholds,
    state,
    now,
    lastReading,
    checkedAt: checkedAt ? new Date(checkedAt) : null,
    refetch: () => Promise.all([latest.refetch(), status.refetch()]),
  }
}
