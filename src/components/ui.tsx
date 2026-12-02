import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import type { SelectHTMLAttributes } from 'react'
import { ChevronDown, Clock, OctagonX, PlugZap, TriangleAlert } from 'lucide-react'

export const ICON = { size: 16, strokeWidth: 1.5, 'aria-hidden': true } as const

export function Card({
  title,
  actions,
  children,
  className = '',
  headingLevel = 2,
}: {
  title: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
  headingLevel?: 2 | 3
}) {
  const id = useId()
  const H = headingLevel === 2 ? 'h2' : 'h3'
  return (
    <section aria-labelledby={id} className={`rounded-lg border border-border bg-surface p-4 md:p-5 ${className}`}>
      <div className="mb-4 flex min-h-7 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <H id={id} className="text-md font-medium text-text">
          {title}
        </H>
        {actions && <div className="flex items-center gap-3 text-sm text-muted">{actions}</div>}
      </div>
      {children}
    </section>
  )
}

/** Dropdown dengan panah sendiri: panah bawaan browser berbeda tiap OS dan menempel ke teks. */
export function Select({ size = 'md', className = '', ...props }: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> & { size?: 'sm' | 'md' }) {
  const h = size === 'sm' ? 'h-9 text-base' : 'h-11 text-md'
  return (
    <span className={`relative inline-flex ${className}`}>
      <select
        {...props}
        className={`${h} w-full appearance-none rounded-md border border-border-strong bg-surface pr-9 pl-3 text-text disabled:opacity-50`}
      />
      <ChevronDown size={16} strokeWidth={1.5} aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" />
    </span>
  )
}

const buttonBase =
  'inline-flex h-9 items-center justify-center gap-2 rounded-md px-3 text-base font-medium transition-colors duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-50'

export const buttonClass = {
  primary: `${buttonBase} bg-accent text-on-accent hover:opacity-90`,
  secondary: `${buttonBase} border border-border-strong bg-surface text-text hover:bg-surface-2`,
  ghost: `${buttonBase} text-muted hover:bg-surface-2 hover:text-text`,
}

export type Level = 'warning' | 'critical'

/** Level selalu ikon + teks, tidak hanya warna. */
export function LevelLabel({ level, children }: { level: Level; children?: ReactNode }) {
  const Icon = level === 'critical' ? OctagonX : TriangleAlert
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium ${level === 'critical' ? 'text-crit' : 'text-warn'}`}>
      <Icon {...ICON} />
      {children ?? (level === 'critical' ? 'Kritis' : 'Peringatan')}
    </span>
  )
}

export function StaleNote({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-muted">
      <Clock {...ICON} />
      {children}
    </span>
  )
}

export function OfflineNote({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-muted">
      <PlugZap {...ICON} />
      {children}
    </span>
  )
}

/** Grafik dengan ringkasan teks yang terlihat dan tabel data alternatif (W3C WAI complex images). */
export function ChartFigure({
  caption,
  chart,
  table,
}: {
  caption: ReactNode
  chart: ReactNode
  table: { caption: string; head: string[]; rows: ReactNode[][] }
}) {
  const [open, setOpen] = useState(false)
  return (
    <figure>
      {chart}
      <figcaption className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 text-sm text-muted">
        <span>{caption}</span>
        <button type="button" className="text-sm text-text underline underline-offset-2" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Sembunyikan tabel data' : 'Lihat tabel data'}
        </button>
      </figcaption>
      {open && (
        <div className="mt-3 max-h-80 overflow-auto rounded-md border border-border">
          <table className="w-full text-sm">
            <caption className="sr-only">{table.caption}</caption>
            <thead className="sticky top-0 bg-surface-2 text-muted">
              <tr>
                {table.head.map((h, i) => (
                  <th key={h} scope="col" className={`px-3 py-2 font-medium ${i === 0 ? 'text-left' : 'text-right'}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i} className="border-t border-border">
                  {r.map((cell, j) => (
                    <td key={j} className={`px-3 py-1.5 ${j === 0 ? 'text-left' : 'text-right'}`}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`rounded-md bg-surface-2 ${className}`} />
}
