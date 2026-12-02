import { useMemo } from 'react'
import { Link } from 'react-router'
import { useHistory, useRecentAlerts, useTodayAlertCounts, useWeather } from '../api/queries'
import { BatteryPanel } from '../components/BatteryPanel'
import { PowerChart } from '../components/charts'
import { EnergyFlow } from '../components/EnergyFlow'
import { WeatherCard } from '../components/WeatherCard'
import { formatAlertValue } from '../components/format'
import { Card, ChartFigure, LevelLabel, OfflineNote, Skeleton, StaleNote } from '../components/ui'
import { METRIC_LABEL } from '../lib/alerts'
import { STATUS_LABEL } from '../lib/battery'
import { formatDateTime, formatEnergy, formatNumber, formatPercent, formatPower, formatRelative, formatTime, formatVoltage } from '../lib/format'
import { coverage, energyWh, INTERVAL_MS, INTERVAL_LABEL } from '../lib/history'
import { presetRange } from '../lib/ranges'
import { sunTimes } from '../lib/sun'
import { startOfWibDay, wibDayKey } from '../lib/time'
import { useLive } from '../lib/useLive'

export function OverviewPage() {
  const live = useLive()
  const data = live.latest.data
  const stale = live.state === 'stale' || live.state === 'offline' || live.state === 'unreachable'

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h1 className="text-xl font-semibold tracking-[-0.01em]">Ringkasan</h1>
        <SystemStatusLine live={live} />
      </div>

      {live.state === 'loading' && <OverviewSkeleton />}

      {live.state === 'no-data' && (
        <Card title="Belum ada data dari perangkat">
          <p className="max-w-prose text-muted">
            Backend belum menerima pembacaan. Pastikan ESP8266 (atau simulator) menyala dan terhubung, lalu halaman ini
            akan terisi otomatis.
          </p>
        </Card>
      )}

      {data && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
          <WeatherCard now={live.now} data={live.state === 'fresh' ? data : null} />
          <Card
            title="Aliran energi"
            className="lg:col-span-8"
            actions={
              live.checkedAt && (
                <span>
                  Dicek {formatTime(live.checkedAt)} WIB
                </span>
              )
            }
          >
            <EnergyFlow data={data} live={live.state === 'fresh'} muted={stale} />
          </Card>
          <Card title="Baterai" className="lg:col-span-4">
            <BatteryPanel data={data} thresholds={live.thresholds.data} />
          </Card>
          <TodaySection now={live.now} />
          <AlertsToday now={live.now} />
        </div>
      )}
    </>
  )
}

function SystemStatusLine({ live }: { live: ReturnType<typeof useLive> }) {
  const data = live.latest.data
  if (!data) return null
  const ago = live.lastReading ? formatRelative(live.lastReading, live.now) : ''
  if (live.state === 'offline') return <OfflineNote>Perangkat offline, terakhir terlihat {ago}</OfflineNote>
  if (live.state === 'unreachable') return <StaleNote>Data lama, diperbarui {ago}</StaleNote>
  if (live.state === 'stale') return <StaleNote>Data lama, {ago}</StaleNote>

  if (data.system_status === 'normal')
    return (
      <p className="flex items-center gap-2 text-sm">
        <span className="size-2 rounded-full bg-ok" aria-hidden />
        Sistem {STATUS_LABEL.normal.toLowerCase()}
      </p>
    )
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <LevelLabel level={data.system_status} />
      {(data.causes ?? []).map((c) => (
        <span key={c.metric}>
          {METRIC_LABEL[c.metric] ?? c.metric} {formatAlertValue(c.metric, c.value)}, batas {formatAlertValue(c.metric, c.threshold)}
        </span>
      ))}
    </p>
  )
}

function TodaySection({ now }: { now: Date }) {
  const spec = useMemo(() => presetRange('today'), [])
  const history = useHistory(spec, '5m')
  const weather = useWeather()
  // Nilai prakiraan per jam adalah rata-rata jam sebelumnya, jadi digambar di tengah jam itu.
  const forecast = useMemo(
    () => weather.data?.forecast_today.map((h) => ({ time: new Date(h.time).getTime() - 30 * 60_000, value: h.expected_power_w })),
    [weather.data],
  )
  const dayStart = startOfWibDay(now)
  const dayEnd = new Date(dayStart.getTime() + 24 * 3_600_000)
  const dayKey = dayStart.getTime()
  const sun = useMemo(() => sunTimes(new Date(dayKey)), [dayKey])
  const interval = INTERVAL_MS['5m']
  const points = history.data?.points ?? []

  const stats = useMemo(() => {
    if (!points.length) return null
    const peak = points.reduce((a, b) => (b.panel.power > a.panel.power ? b : a))
    return {
      panelWh: energyWh(points, interval, (p) => p.panel.power),
      loadWh: energyWh(points, interval, (p) => p.beban.power),
      cov: coverage(points.length, dayKey, now.getTime(), interval),
      peak,
      vmin: Math.min(...points.map((p) => p.baterai.voltage)),
      vmax: Math.max(...points.map((p) => p.baterai.voltage)),
    }
  }, [points, interval, dayKey, now])

  return (
    <>
      <Card title="Hari ini" className="lg:col-span-8" actions={<span>{INTERVAL_LABEL['5m']}</span>}>
        {history.isPending && <Skeleton className="h-[280px]" />}
        {history.isError && !history.data && (
          <p className="flex h-[280px] items-center justify-center gap-3 text-muted">
            Grafik gagal dimuat: {history.error.message}
            <button type="button" className="text-text underline underline-offset-2" onClick={() => void history.refetch()}>
              Coba lagi
            </button>
          </p>
        )}
        {history.data && (
          <ChartFigure
            chart={
              <PowerChart
                points={points}
                intervalMs={interval}
                from={dayStart}
                to={dayEnd}
                daylight={sun}
                now={now}
                forecast={forecast}
                label="Grafik daya panel, beban, dan baterai hari ini"
              />
            }
            caption={
              <>
                Area abu-abu adalah siang hari di Yogyakarta, terbit {formatTime(sun.sunrise)} dan terbenam{' '}
                {formatTime(sun.sunset)} WIB. Garis putus-putus ungu adalah baterai: positif berarti mengisi, negatif berarti
                mengosongkan.{forecast && ' Garis titik oranye adalah potensi panel dari prakiraan cuaca.'}
                {stats && ` Puncak panel ${formatPower(stats.peak.panel.power)} pukul ${formatTime(new Date(stats.peak.timestamp))}.`}
                {history.data.truncated && ' Data terpotong, awal hari tidak tampil.'}
              </>
            }
            table={{
              caption: 'Daya rata-rata 5 menit hari ini',
              head: ['Waktu (WIB)', 'Panel (W)', 'Beban (W)', 'Baterai (W)'],
              rows: points.map((p) => [
                formatTime(new Date(p.timestamp)),
                formatNumber(p.panel.power, 2),
                formatNumber(p.beban.power, 2),
                formatNumber(p.baterai.power, 2),
              ]),
            }}
          />
        )}
      </Card>

      <Card title="Energi hari ini" className="lg:col-span-4">
        {!stats ? (
          <p className="text-muted">{history.isPending ? 'Memuat…' : 'Belum ada data sejak 00.00 WIB'}</p>
        ) : (
          <div className="flex flex-col gap-5">
            <dl className="grid grid-cols-2 gap-4">
              <Stat label="Dihasilkan panel" value={formatEnergy(stats.panelWh)} ink="bg-panel" />
              <Stat label="Dipakai beban" value={formatEnergy(stats.loadWh)} ink="bg-load" />
            </dl>
            {weather.data && (
              <p className="text-sm">
                Perkiraan dari cuaca: <span className="font-medium">{formatEnergy(weather.data.expected_wh_today)}</span> potensi panel
                sepanjang hari
              </p>
            )}
            <p className="text-sm text-muted">
              Cakupan data {formatPercent(stats.cov)} sejak 00.00 WIB.
              {stats.cov < 90 && ' Energi sebenarnya bisa lebih besar karena ada celah data.'}
            </p>
            <div className="border-t border-border pt-4">
              <h3 className="text-sm font-medium text-muted">Ekstrem hari ini, dari rata-rata 5 menit</h3>
              <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted">Puncak panel</dt>
                <dd className="text-right">
                  {formatPower(stats.peak.panel.power)}, {formatTime(new Date(stats.peak.timestamp))}
                </dd>
                <dt className="text-muted">Baterai terendah</dt>
                <dd className="text-right">{formatVoltage(stats.vmin)}</dd>
                <dt className="text-muted">Baterai tertinggi</dt>
                <dd className="text-right">{formatVoltage(stats.vmax)}</dd>
              </dl>
            </div>
          </div>
        )}
      </Card>
    </>
  )
}

function Stat({ label, value, ink }: { label: string; value: string; ink: string }) {
  return (
    <div>
      <dt className="flex items-center gap-2 text-sm text-muted">
        <span className={`h-0.5 w-3 rounded-full ${ink}`} aria-hidden />
        {label}
      </dt>
      <dd className="mt-1 font-mono text-xl font-medium tracking-[-0.01em]">{value}</dd>
    </div>
  )
}

function AlertsToday({ now }: { now: Date }) {
  const recent = useRecentAlerts(5)
  const counts = useTodayAlertCounts(startOfWibDay(now))
  const count = (n: number | undefined) => (n === undefined ? '…' : n >= 200 ? '200+' : formatNumber(n, 0))
  return (
    <Card
      title="Alert"
      className="lg:col-span-12"
      actions={
        <Link to="/alert" className="text-text underline underline-offset-2">
          Lihat semua alert
        </Link>
      }
    >
      <p className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <span className="text-muted">Hari ini:</span>
        <LevelLabel level="critical">Kritis {count(counts.critical.data?.length)}</LevelLabel>
        <LevelLabel level="warning">Peringatan {count(counts.warning.data?.length)}</LevelLabel>
      </p>
      {recent.data && recent.data.length === 0 && <p className="text-muted">Tidak ada alert tercatat</p>}
      {recent.data && recent.data.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <caption className="sr-only">5 alert terbaru</caption>
            <thead className="text-left text-muted">
              <tr>
                <th scope="col" className="py-2 pr-4 font-medium">Waktu</th>
                <th scope="col" className="py-2 pr-4 font-medium">Level</th>
                <th scope="col" className="py-2 pr-4 font-medium">Metrik</th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">Nilai</th>
                <th scope="col" className="py-2 text-right font-medium">Batas</th>
              </tr>
            </thead>
            <tbody>
              {recent.data.map((a) => (
                <tr key={a.id} className="border-t border-border">
                  <td className="py-2 pr-4">
                    {/* Alert dari hari sebelumnya diberi tanggal supaya tidak terbaca sebagai hari ini */}
                    {wibDayKey(new Date(a.timestamp)) === wibDayKey(now) ? formatTime(new Date(a.timestamp)) : formatDateTime(new Date(a.timestamp))}
                  </td>
                  <td className="py-2 pr-4">
                    <LevelLabel level={a.level} />
                  </td>
                  <td className="py-2 pr-4">{METRIC_LABEL[a.metric] ?? a.metric}</td>
                  <td className="py-2 pr-4 text-right">{formatAlertValue(a.metric, a.value)}</td>
                  <td className="py-2 text-right">{formatAlertValue(a.metric, a.threshold)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

function OverviewSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6" aria-busy="true" aria-label="Memuat ringkasan">
      <Skeleton className="h-72 lg:col-span-8" />
      <Skeleton className="h-72 lg:col-span-4" />
      <Skeleton className="h-96 lg:col-span-8" />
      <Skeleton className="h-96 lg:col-span-4" />
    </div>
  )
}
