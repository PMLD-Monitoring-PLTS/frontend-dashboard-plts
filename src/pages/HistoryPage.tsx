import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { downloadCsv } from '../api/endpoints'
import { useDaily, useHistory, useThresholds } from '../api/queries'
import { BatteryChart, DailyEnergyChart, PowerChart } from '../components/charts'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { RangePicker, useRangeParam } from '../components/RangePicker'
import { buttonClass, Card, ChartFigure, ICON, Skeleton } from '../components/ui'
import { formatDate, formatDateTime, formatEnergy, formatNumber, formatPercent, formatPower, formatVoltage } from '../lib/format'
import { INTERVAL_LABEL, INTERVAL_MS, pickInterval } from '../lib/history'
import { DAY } from '../lib/time'

export function HistoryPage() {
  const { spec, preset } = useRangeParam('24h')
  // Rentang dihitung sekali per spec untuk memilih interval; query menghitung ulang saat fetch.
  const range = useMemo(() => spec.resolve(new Date()), [spec.key])
  const rangeMs = range.to.getTime() - range.from.getTime()
  const interval = pickInterval(rangeMs)
  const history = useHistory(spec, interval)
  const thresholds = useThresholds()
  const points = history.data?.points ?? []
  const from = history.data?.range.from ?? range.from
  const to = history.data?.range.to ?? range.to
  const intervalMs = INTERVAL_MS[interval]

  // Rekap harian dihitung di server dari data per 5 menit (lebih teliti dari titik grafik).
  const daily = useDaily(range.from, range.to, rangeMs >= 2 * DAY)
  const days = (daily.data ?? []).map((d) => ({ day: d.date, panelWh: d.panel_wh, loadWh: d.load_wh, coverage: d.coverage }))

  return (
    <>
      <div className="mb-6 flex flex-col gap-4">
        <h1 className="text-xl font-semibold tracking-[-0.01em]">Riwayat</h1>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <RangePicker preset={preset} />
          <CsvButton from={from} to={to} />
        </div>
        <p className="text-sm text-muted">
          {formatDateTime(from)} sampai {formatDateTime(to)}, {INTERVAL_LABEL[interval]}
          {spec.live ? ', diperbarui tiap 5 menit' : ''}
        </p>
      </div>

      {history.isPending && <Skeleton className="h-96" />}
      {history.isError && !history.data && (
        <Card title="Riwayat gagal dimuat">
          <p className="flex flex-wrap items-center gap-3 text-muted">
            {history.error.message}
            <button type="button" className="text-text underline underline-offset-2" onClick={() => void history.refetch()}>
              Coba lagi
            </button>
          </p>
        </Card>
      )}

      {history.data && (
        <div className="flex flex-col gap-4 lg:gap-6">
          {history.data.truncated && (
            <p role="status" className="rounded-md border-l-[3px] border-warn bg-warn-bg px-4 py-3 text-sm">
              Data terpotong: hanya 1.000 titik terbaru yang tampil. Persempit rentang untuk melihat awal rentang.
            </p>
          )}
          {points.length === 0 && (
            <Card title="Tidak ada data pada rentang ini">
              <p className="text-muted">Perangkat tidak mengirim pembacaan pada rentang ini. Coba rentang lain.</p>
            </Card>
          )}
          {points.length > 0 && (
            <>
              <Card title="Daya">
                <ChartFigure
                  chart={<PowerChart points={points} intervalMs={intervalMs} from={from} to={to} height={320} label="Grafik daya panel, beban, dan baterai" />}
                  caption={`Garis putus-putus adalah baterai: positif berarti mengisi, negatif berarti mengosongkan. Puncak panel ${formatPower(Math.max(...points.map((p) => p.panel.power)))}.`}
                  table={{
                    caption: 'Daya per titik',
                    head: ['Waktu (WIB)', 'Panel (W)', 'Beban (W)', 'Baterai (W)'],
                    rows: points.map((p) => [
                      formatDateTime(new Date(p.timestamp)),
                      formatNumber(p.panel.power, 2),
                      formatNumber(p.beban.power, 2),
                      formatNumber(p.baterai.power, 2),
                    ]),
                  }}
                />
              </Card>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
                <Card title="Tegangan baterai">
                  <ChartFigure
                    chart={<BatteryChart metric="voltage" points={points} intervalMs={intervalMs} from={from} to={to} thresholds={thresholds.data} label="Grafik tegangan baterai dengan batas peringatan dan kritis" />}
                    caption={`Terendah ${formatVoltage(Math.min(...points.map((p) => p.baterai.voltage)))}, tertinggi ${formatVoltage(Math.max(...points.map((p) => p.baterai.voltage)))}.`}
                    table={{
                      caption: 'Tegangan baterai per titik',
                      head: ['Waktu (WIB)', 'Tegangan (V)'],
                      rows: points.map((p) => [formatDateTime(new Date(p.timestamp)), formatNumber(p.baterai.voltage, 2)]),
                    }}
                  />
                </Card>
                <Card title="Arus baterai">
                  <ChartFigure
                    chart={<BatteryChart metric="current" points={points} intervalMs={intervalMs} from={from} to={to} thresholds={thresholds.data} label="Grafik arus baterai dengan batas discharge" />}
                    caption={`Negatif berarti mengosongkan. Discharge terbesar ${formatNumber(Math.min(...points.map((p) => p.baterai.current)), 0)} mA.`}
                    table={{
                      caption: 'Arus baterai per titik',
                      head: ['Waktu (WIB)', 'Arus (mA)'],
                      rows: points.map((p) => [formatDateTime(new Date(p.timestamp)), formatNumber(p.baterai.current, 0)]),
                    }}
                  />
                </Card>
              </div>
              {days.length > 0 && (
                <Card title="Energi harian">
                  <ChartFigure
                    chart={<DailyEnergyChart days={days} label="Grafik batang energi panel dan beban per hari" />}
                    caption={`Total ${formatEnergy(days.reduce((s, d) => s + d.panelWh, 0))} dari panel dan ${formatEnergy(days.reduce((s, d) => s + d.loadWh, 0))} dipakai beban.`}
                    table={{
                      caption: 'Rekap harian',
                      head: ['Tanggal', 'Panel', 'Beban', 'Puncak panel', 'Baterai min', 'Baterai maks', 'Alert', 'Cakupan'],
                      rows: (daily.data ?? []).map((d) => [
                        formatDate(new Date(`${d.date}T12:00:00+07:00`)),
                        formatEnergy(d.panel_wh),
                        formatEnergy(d.load_wh),
                        formatPower(d.panel_pmax),
                        formatVoltage(d.battery_vmin),
                        formatVoltage(d.battery_vmax),
                        `${d.alerts_critical} kritis, ${d.alerts_warning} peringatan`,
                        formatPercent(d.coverage),
                      ]),
                    }}
                  />
                </Card>
              )}
            </>
          )}
        </div>
      )}
    </>
  )
}

function CsvButton({ from, to }: { from: Date; to: Date }) {
  const [confirm, setConfirm] = useState(false)
  const [state, setState] = useState<{ busy: boolean; message: string | null; error: boolean }>({ busy: false, message: null, error: false })
  const long = to.getTime() - from.getTime() > 31 * DAY

  async function run() {
    setConfirm(false)
    setState({ busy: true, message: null, error: false })
    try {
      const name = await downloadCsv(from, to)
      setState({ busy: false, message: `${name} diunduh`, error: false })
    } catch (e) {
      setState({ busy: false, message: `CSV gagal diunduh: ${e instanceof Error ? e.message : 'kesalahan tidak dikenal'}`, error: true })
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button type="button" className={buttonClass.secondary} disabled={state.busy} onClick={() => (long ? setConfirm(true) : void run())}>
        <Download {...ICON} />
        {state.busy ? 'Mengunduh…' : 'Unduh CSV'}
      </button>
      <p role="status" className={`text-xs ${state.error ? 'text-crit' : 'text-muted'}`}>
        {state.message}
      </p>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Unduh CSV rentang panjang?" confirmLabel="Unduh CSV" onConfirm={() => void run()}>
        Rentang ini lebih dari 31 hari. Backend memuat semua baris sekaligus, jadi unduhan bisa lama dan berukuran besar.
      </ConfirmDialog>
    </div>
  )
}
