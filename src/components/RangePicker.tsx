import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { customRange, presetRange, PRESETS, type PresetId, type RangeSpec } from '../lib/ranges'
import { fromWibInputValue, HOUR, toWibInputValue } from '../lib/time'
import { buttonClass } from './ui'

/** Rentang aktif dari query string (?preset= atau ?from=&to=), default "24 jam". */
export function useRangeParam(defaultPreset: PresetId = '24h'): { spec: RangeSpec; preset: PresetId | 'custom' } {
  const [params] = useSearchParams()
  const from = params.get('from')
  const to = params.get('to')
  if (from && to) {
    const f = new Date(from)
    const t = new Date(to)
    if (!Number.isNaN(f.getTime()) && !Number.isNaN(t.getTime()) && f < t) return { spec: customRange(f, t), preset: 'custom' }
  }
  const p = params.get('preset') as PresetId | null
  const id = PRESETS.some((x) => x.id === p) ? p! : defaultPreset
  return { spec: presetRange(id), preset: id }
}

export function RangePicker({ preset, legend = 'Rentang waktu' }: { preset: PresetId | 'custom'; legend?: string }) {
  const [params, setParams] = useSearchParams()
  const [showCustom, setShowCustom] = useState(preset === 'custom')
  const now = new Date()
  const [from, setFrom] = useState(params.get('from') ? toWibInputValue(new Date(params.get('from')!)) : toWibInputValue(new Date(now.getTime() - 24 * HOUR)))
  const [to, setTo] = useState(params.get('to') ? toWibInputValue(new Date(params.get('to')!)) : toWibInputValue(now))
  const [error, setError] = useState<string | null>(null)

  function choose(id: PresetId) {
    const next = new URLSearchParams(params)
    next.delete('from')
    next.delete('to')
    next.set('preset', id)
    setParams(next)
    setShowCustom(false)
  }

  function applyCustom() {
    const f = fromWibInputValue(from)
    const t = fromWibInputValue(to)
    if (!f || !t) return setError('Isi tanggal dan jam mulai serta selesai')
    if (f >= t) return setError('Waktu mulai harus sebelum waktu selesai')
    setError(null)
    const next = new URLSearchParams(params)
    next.delete('preset')
    next.set('from', f.toISOString())
    next.set('to', t.toISOString())
    setParams(next)
  }

  const chip = (active: boolean) =>
    `h-8 rounded-md px-3 text-sm transition-colors duration-150 ${
      active ? 'bg-accent font-medium text-on-accent' : 'border border-border bg-surface text-text hover:bg-surface-2'
    }`

  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button key={p.id} type="button" className={chip(preset === p.id)} aria-pressed={preset === p.id} onClick={() => choose(p.id)}>
            {p.label}
          </button>
        ))}
        <button
          type="button"
          className={chip(preset === 'custom')}
          aria-pressed={preset === 'custom'}
          aria-expanded={showCustom}
          onClick={() => setShowCustom(!showCustom)}
        >
          Pilih tanggal
        </button>
      </div>
      {showCustom && (
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">Mulai (WIB)</span>
            <input type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 rounded-md border border-border-strong bg-surface px-2 text-md" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">Selesai (WIB)</span>
            <input type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 rounded-md border border-border-strong bg-surface px-2 text-md" />
          </label>
          <button type="button" className={buttonClass.secondary} onClick={applyCustom}>
            Terapkan
          </button>
          {error && (
            <p role="alert" className="w-full text-sm text-crit">
              {error}
            </p>
          )}
        </div>
      )}
    </fieldset>
  )
}
