import { useSearchParams } from 'react-router'
import { useWeather } from '../api/queries'
import { formatEnergy, formatNumber, formatPower, formatTime } from '../lib/format'
import { CONDITION_LABEL, isCondition, type Condition } from '../lib/sky'
import { sunTimes } from '../lib/sun'
import { fromWibInputValue, toWibIso } from '../lib/time'
import type { RealtimeData } from '../api/types'
import { SkyScene, type SiteState } from './SkyScene'
import { siteFromData } from '../lib/site'
import { Card } from './ui'

export function WeatherCard({ now, data }: { now: Date; data: RealtimeData | null }) {
  const weather = useWeather()
  const w = weather.data
  const preview = usePreview(now)
  const fallback = sunTimes(now)
  const sunrise = w ? new Date(w.sunrise) : fallback.sunrise
  const sunset = w ? new Date(w.sunset) : fallback.sunset
  const liveCondition: Condition = w && isCondition(w.current.condition) ? w.current.condition : 'clear'
  const condition = preview.condition ?? liveCondition
  const cloudCover = preview.cloudCover ?? w?.current.cloud_cover ?? 0
  const label = w
    ? `${CONDITION_LABEL[condition]} di Yogyakarta, awan ${formatNumber(w.current.cloud_cover, 0)} %, ${formatNumber(w.current.temperature, 0)} °C`
    : 'Langit di lokasi PLTS, data cuaca belum tersedia'

  return (
    <Card
      title="Langit di lokasi"
      className="lg:col-span-12"
      actions={w && <span>Yogyakarta, {w.stale ? 'data cuaca lama' : `diperbarui ${formatTime(new Date(w.current.time))} WIB`}</span>}
    >
      <div className="grid gap-5 lg:grid-cols-[2fr_1fr] lg:items-center">
        <div className="overflow-hidden rounded-md">
          <SkyScene
            now={preview.time ?? now}
            sunrise={sunrise}
            sunset={sunset}
            condition={condition}
            cloudCover={cloudCover}
            site={preview.time ? previewSite(preview.time, condition) : siteFromData(data)}
            label={label}
          />
        </div>
        {weather.isError && !w && <p className="text-muted">Data cuaca belum bisa diambil. Posisi matahari tetap dihitung dari jam.</p>}
        {w && (
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted">Cuaca</dt>
            <dd className="text-right font-medium">{CONDITION_LABEL[liveCondition]}</dd>
            <dt className="text-muted">Suhu</dt>
            <dd className="text-right">{formatNumber(w.current.temperature, 0)} °C</dd>
            <dt className="text-muted">Tutupan awan</dt>
            <dd className="text-right">{formatNumber(w.current.cloud_cover, 0)} %</dd>
            <dt className="text-muted">Radiasi di bidang panel</dt>
            <dd className="text-right">{formatNumber(w.current.gti, 0)} W/m²</dd>
            <dt className="text-muted">Potensi panel sekarang</dt>
            <dd className="text-right">{formatPower(w.current.expected_power_w)}</dd>
            <dt className="text-muted">Terbit, terbenam</dt>
            <dd className="text-right">
              {formatTime(sunrise)}, {formatTime(sunset)} WIB
            </dd>
            <div className="col-span-2 my-1 border-t border-border" aria-hidden />
            <dt className="text-muted">Perkiraan energi hari ini</dt>
            <dd className="text-right font-medium">{formatEnergy(w.expected_wh_today)}</dd>
          </dl>
        )}
      </div>
      {preview.active && (
        <p role="status" className="mt-4 text-sm">
          Pratinjau gambar langit{preview.time ? ` pukul ${formatTime(preview.time)}` : ''}
          {preview.condition ? `, ${CONDITION_LABEL[preview.condition].toLowerCase()}` : ''}. Angka di samping tetap data asli.
        </p>
      )}
      {w && (
        <p className="mt-4 max-w-prose text-xs text-muted">
          Perkiraan memakai prakiraan radiasi Open-Meteo dan asumsi panel {formatNumber(w.panel.wp, 0)} Wp menghadap utara,
          miring {formatNumber(w.panel.tilt, 0)}°, efisiensi sistem {formatNumber(w.panel.performance_ratio * 100, 0)} %. Saat
          aki penuh, controller membatasi arus panel sehingga daya terukur bisa lebih rendah dari potensinya.
        </p>
      )}
    </Card>
  )
}

const PREVIEW_CLOUD: Record<Condition, number> = {
  clear: 5,
  partly_cloudy: 50,
  overcast: 95,
  fog: 90,
  drizzle: 85,
  rain: 100,
  storm: 100,
}

/**
 * Pratinjau untuk demo/presentasi: ?jam=08:00 dan/atau ?cuaca=rain mengganti GAMBAR langit saja,
 * tanpa mengubah data. Berguna karena presentasi sering berlangsung saat di lokasi sudah malam.
 */
function usePreview(now: Date) {
  const [params] = useSearchParams()
  const jam = params.get('jam')
  const cuaca = params.get('cuaca')
  const time = jam && /^\d{2}:\d{2}$/.test(jam) ? fromWibInputValue(`${toWibIso(now).slice(0, 10)}T${jam}`) : null
  const condition = cuaca && isCondition(cuaca) ? cuaca : null
  return {
    active: Boolean(time || condition),
    time,
    condition,
    cloudCover: condition ? PREVIEW_CLOUD[condition] : null,
  }
}

/** Untuk pratinjau: perilaku khas pada jam itu, bukan data. */
function previewSite(time: Date, condition: Condition): SiteState {
  const h = Number(toWibIso(time).slice(11, 13))
  const day = h >= 6 && h < 17
  return {
    charging: day && condition !== 'storm' && condition !== 'rain',
    lampOn: h >= 18 || h < 6,
    phoneCharging: h >= 19 && h < 21,
    battery: 'ok',
  }
}
