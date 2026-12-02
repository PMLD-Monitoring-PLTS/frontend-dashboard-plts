import { Link } from 'react-router'
import type { RealtimeData, ThresholdsConfig } from '../api/types'
import { batteryDirection, DIRECTION_LABEL, estimateSoc, SOC_LABEL } from '../lib/battery'
import { formatCurrent, formatNumber, formatVoltage } from '../lib/format'
import { usePrefs } from '../lib/prefs'

// Rentang tampilan indikator untuk baterai 12 V.
const SCALE_MIN = 10.5
const SCALE_MAX = 14.5
const pct = (v: number) => `${Math.min(100, Math.max(0, ((v - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100))}%`

export function BatteryPanel({ data, thresholds }: { data: RealtimeData; thresholds: ThresholdsConfig | undefined }) {
  const { chemistry } = usePrefs()
  const { voltage, current } = data.baterai
  const dir = batteryDirection(current)
  const soc = estimateSoc(chemistry, voltage, current)
  const t = thresholds?.baterai.voltage_low

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="font-mono text-2xl font-medium tracking-[-0.02em]">
          {formatNumber(voltage, 2)}
          <span className="ml-1 font-sans text-md text-muted">V</span>
        </p>
        <p className="mt-1 text-sm text-muted">
          {DIRECTION_LABEL[dir]}, {formatCurrent(current)}
        </p>
      </div>

      <div>
        <div className="relative h-2 rounded-sm bg-surface-2" aria-hidden>
          {t && (
            <>
              <span className="absolute inset-y-0 left-0 rounded-l-sm bg-crit-bg" style={{ width: pct(t.critical) }} />
              <span className="absolute -inset-y-1 w-0.5 bg-crit" style={{ left: pct(t.critical) }} />
              <span className="absolute -inset-y-1 w-0.5 bg-warn" style={{ left: pct(t.warning) }} />
            </>
          )}
          <span
            className="absolute -top-1 size-4 -translate-x-1/2 rounded-full border-2 border-surface bg-battery"
            style={{ left: pct(voltage) }}
          />
        </div>
        <div className="mt-2 flex justify-between text-xs text-muted">
          <span>{formatNumber(SCALE_MIN, 1)} V</span>
          {t && (
            <span>
              Batas {formatNumber(t.critical, 1)} / {formatNumber(t.warning, 1)} V
            </span>
          )}
          <span>{formatNumber(SCALE_MAX, 1)} V</span>
        </div>
        {t && (
          <p className="sr-only">
            Tegangan {formatVoltage(voltage)}. Batas peringatan {formatVoltage(t.warning)}, batas kritis {formatVoltage(t.critical)}.
          </p>
        )}
      </div>

      <div className="border-t border-border pt-4 text-sm">
        <p className="text-muted">Perkiraan kapasitas</p>
        {soc.kind === 'unknown-chemistry' && (
          <p className="mt-1">
            Pilih jenis baterai di{' '}
            <Link to="/pengaturan" className="underline underline-offset-2">
              Pengaturan
            </Link>{' '}
            untuk melihat perkiraan
          </p>
        )}
        {soc.kind === 'not-resting' && (
          <p className="mt-1">
            {soc.direction === 'charging'
              ? 'Sedang mengisi, tegangan belum mencerminkan kapasitas'
              : 'Sedang berbeban, tegangan belum mencerminkan kapasitas'}
          </p>
        )}
        {soc.kind === 'band' && (
          <>
            <p className="mt-1 text-md font-medium">{SOC_LABEL[soc.band]}</p>
            <p className="mt-1 text-xs text-muted">
              Perkiraan dari tegangan, hanya valid saat baterai diam (minimal 30 menit untuk LiFePO4, 4 jam untuk
              lead-acid)
            </p>
          </>
        )}
      </div>
    </div>
  )
}
