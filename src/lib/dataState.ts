/** Pembacaan lebih tua dari 2× periode perangkat (60 s) dianggap data lama. */
export const STALE_AFTER_MS = 120_000

export type DataState = 'loading' | 'unreachable' | 'no-data' | 'offline' | 'stale' | 'fresh'

export type DataStateInput = {
  /** Belum ada respons sama sekali (load pertama). */
  pending: boolean
  /** Query gagal karena jaringan atau 5xx setelah retry. */
  unreachable: boolean
  /** /latest 404 atau ingest_last_seen null. */
  noData: boolean
  deviceOnline: boolean | undefined
  lastReading: Date | null
  now: Date
}

/** Dievaluasi berurutan: masalah server tidak boleh ditampilkan sebagai perangkat offline. */
export function deriveDataState(i: DataStateInput): DataState {
  if (i.pending) return 'loading'
  if (i.unreachable) return 'unreachable'
  if (i.noData || !i.lastReading) return 'no-data'
  if (i.deviceOnline === false) return 'offline'
  if (i.now.getTime() - i.lastReading.getTime() > STALE_AFTER_MS) return 'stale'
  return 'fresh'
}
