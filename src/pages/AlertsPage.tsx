import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ackAlert, getAlertLog } from '../api/endpoints'
import { formatAlertValue } from '../components/format'
import { RangePicker, useRangeParam } from '../components/RangePicker'
import { buttonClass, Card, LevelLabel, Skeleton } from '../components/ui'
import { ALERT_PAGE_SIZE, LEVEL_LABEL, mergeAlertPage, METRIC_LABEL, type AlertPageState } from '../lib/alerts'
import { formatDateTime, formatTime } from '../lib/format'
import { ApiError } from '../api/client'

type Level = 'all' | 'warning' | 'critical'

export function AlertsPage() {
  const [params, setParams] = useSearchParams()
  const { spec, preset } = useRangeParam('7d')
  const levelParam = params.get('level')
  const level: Level = levelParam === 'warning' || levelParam === 'critical' ? levelParam : 'all'
  const range = useMemo(() => spec.resolve(new Date()), [spec.key])

  const [page, setPage] = useState<AlertPageState>({ items: [], cursor: null })
  const [status, setStatus] = useState<'loading' | 'idle' | 'more' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)

  // Respons dari filter lama diabaikan supaya tidak tercampur saat filter diganti cepat.
  const generation = useRef(0)

  async function load(state: AlertPageState, cursor?: string) {
    const gen = generation.current
    try {
      const res = await getAlertLog({
        from: range.from,
        to: range.to,
        level: level === 'all' ? undefined : level,
        cursor,
        limit: ALERT_PAGE_SIZE,
      })
      if (gen !== generation.current) return
      setPage(mergeAlertPage(state, res.alerts, res.next_cursor ?? null))
      setStatus('idle')
    } catch (e) {
      if (gen !== generation.current) return
      setError(e instanceof ApiError ? e.message : 'Log alert gagal dimuat')
      setStatus('error')
    }
  }

  useEffect(() => {
    generation.current++
    const empty = { items: [], cursor: null }
    setPage(empty)
    setStatus('loading')
    setError(null)
    void load(empty)
    // Muat ulang dari awal hanya saat filter berubah (spec berganti identitas setiap render).
  }, [spec.key, level])

  function setLevel(next: Level) {
    const p = new URLSearchParams(params)
    if (next === 'all') p.delete('level')
    else p.set('level', next)
    setParams(p)
  }

  const chip = (active: boolean) =>
    `h-8 rounded-md px-3 text-sm transition-colors duration-150 ${
      active ? 'bg-accent font-medium text-on-accent' : 'border border-border bg-surface text-text hover:bg-surface-2'
    }`

  return (
    <>
      <div className="mb-6 flex flex-col gap-4">
        <h1 className="text-xl font-semibold tracking-[-0.01em]">Alert</h1>
        <RangePicker preset={preset} />
        <fieldset>
          <legend className="sr-only">Level</legend>
          <div className="flex flex-wrap gap-2">
            {(['all', 'critical', 'warning'] as const).map((l) => (
              <button key={l} type="button" className={chip(level === l)} aria-pressed={level === l} onClick={() => setLevel(l)}>
                {l === 'all' ? 'Semua level' : LEVEL_LABEL[l]}
              </button>
            ))}
          </div>
        </fieldset>
        <p className="text-sm text-muted">
          Satu baris adalah satu kejadian: dimulai saat batas terlampaui dan selesai saat nilainya kembali normal.
        </p>
      </div>

      <Card title="Log alert">
        {status === 'loading' && <Skeleton className="h-64" />}
        {status === 'error' && page.items.length === 0 && (
          <p className="flex flex-wrap items-center gap-3 text-muted">
            {error}
            <button type="button" className="text-text underline underline-offset-2" onClick={() => void load({ items: [], cursor: null })}>
              Coba lagi
            </button>
          </p>
        )}
        {status !== 'loading' && status !== 'error' && page.items.length === 0 && (
          <p className="text-muted">Tidak ada alert pada rentang ini</p>
        )}
        {page.items.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <caption className="sr-only">Log alert, terbaru di atas</caption>
                <thead className="text-left text-muted">
                  <tr>
                    <th scope="col" className="py-2 pr-4 font-medium">Waktu (WIB)</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Level</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Metrik</th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">Nilai</th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">Batas</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Status</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Telegram</th>
                    <th scope="col" className="py-2 font-medium">Dilihat</th>
                  </tr>
                </thead>
                <tbody>
                  {page.items.map((a) => (
                    <tr key={a.id} className="border-t border-border align-top">
                      <td className="whitespace-nowrap py-2 pr-4">{formatDateTime(new Date(a.timestamp))}</td>
                      <td className="py-2 pr-4">
                        <LevelLabel level={a.level} />
                      </td>
                      <td className="py-2 pr-4">{METRIC_LABEL[a.metric] ?? a.metric}</td>
                      <td className="py-2 pr-4 text-right">{formatAlertValue(a.metric, a.value)}</td>
                      <td className="py-2 pr-4 text-right">{formatAlertValue(a.metric, a.threshold)}</td>
                      <td className="py-2 pr-4">
                        {a.state === 'active' ? (
                          <span className="font-medium">Masih berlangsung</span>
                        ) : (
                          <span className="text-muted">Selesai {a.resolved_at ? formatTime(new Date(a.resolved_at)) : ''}</span>
                        )}
                      </td>
                      <td className="py-2 pr-4 text-muted">{a.delivered_to_telegram ? 'Terkirim' : 'Belum terkirim'}</td>
                      <td className="py-2">
                        {a.acknowledged_at ? (
                          <span className="text-muted">
                            {formatTime(new Date(a.acknowledged_at))}
                            {a.acknowledged_by && (
                              <span className="block text-sm">
                                oleh {a.acknowledged_by}
                                {a.acknowledged_via === 'telegram' ? ' via Telegram' : ''}
                              </span>
                            )}
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="text-text underline underline-offset-2"
                            onClick={async () => {
                              try {
                                const updated = await ackAlert(a.id)
                                setPage((p) => ({ ...p, items: p.items.map((x) => (x.id === a.id ? updated : x)) }))
                              } catch (e) {
                                setError(e instanceof ApiError ? e.message : 'Gagal menandai alert')
                              }
                            }}
                          >
                            Tandai dilihat
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted">
              <span>{page.items.length} alert ditampilkan</span>
              {page.cursor && (
                <button
                  type="button"
                  className={buttonClass.secondary}
                  disabled={status === 'more'}
                  onClick={() => {
                    setStatus('more')
                    void load(page, page.cursor ?? undefined)
                  }}
                >
                  {status === 'more' ? 'Memuat…' : 'Muat lebih lama'}
                </button>
              )}
              {error && <span className="text-crit">{error}</span>}
            </div>
          </>
        )}
      </Card>
    </>
  )
}
