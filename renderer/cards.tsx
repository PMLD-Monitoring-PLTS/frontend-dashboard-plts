import type { ReactNode } from 'react'
import type { AlertItem, HistoryPoint, RealtimeData, WeatherData } from '../src/api/types'
import { SkyScene } from '../src/components/SkyScene'
import { METRIC_LABEL } from '../src/lib/alerts'
import { DIRECTION_LABEL, batteryDirection } from '../src/lib/battery'
import { flows, flowSentence } from '../src/lib/flow'
import { formatCurrent, formatDate, formatDateTime, formatEnergy, formatNumber, formatPower, formatTime, formatVoltage } from '../src/lib/format'
import { CONDITION_LABEL, isCondition, type Condition } from '../src/lib/sky'
import { siteFromData } from '../src/lib/site'
import { sunTimes } from '../src/lib/sun'
import { startOfWibDay } from '../src/lib/time'
import { formatAlertValue } from '../src/components/format'

// Kartu PNG untuk Telegram (1280×720). Warna hex langsung: resvg tidak membaca CSS variable.
export const W = 1280
export const H = 720
const C = {
  bg: '#f9f9f8',
  surface: '#ffffff',
  border: '#dad9d6',
  text: '#21201c',
  muted: '#63635e',
  panel: '#B86E00',
  load: '#0B7A8A',
  battery: '#6E56CF',
  warn: '#94560A',
  warnBg: '#fff7c2',
  crit: '#C8232C',
  critBg: '#feebec',
  ok: '#1A7F64',
}
const SANS = 'IBM Plex Sans'
const MONO = 'IBM Plex Mono'

function Frame({ children }: { children: ReactNode }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} fontFamily={SANS}>
      <rect width={W} height={H} fill={C.bg} />
      {children}
    </svg>
  )
}

function Logo({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <mask id="logo-m">
        <rect width={24} height={24} fill="#fff" />
        <path d="M9.2 16.5l1.6-5.2 2.2 8 1.4-2.8" fill="none" stroke="#000" strokeWidth={3.8} strokeLinecap="round" strokeLinejoin="round" />
      </mask>
      <path d="M3.5 14.6a8.5 8.5 0 0 1 17 0z" fill={C.panel} mask="url(#logo-m)" />
      <path d="M1.5 16.5H9.2l1.6-5.2 2.2 8 1.4-2.8h8.1" fill="none" stroke={C.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  )
}

function Footer({ when }: { when: Date }) {
  return (
    <g>
      <Logo x={40} y={662} s={1.3} />
      <text x={78} y={688} fontSize={22} fontWeight={600} fill={C.text}>
        SolarPulse
      </text>
      <text x={W - 40} y={688} fontSize={20} fill={C.muted} textAnchor="end">
        Yogyakarta, {formatDateTime(when)}
      </text>
    </g>
  )
}

type Tone = 'normal' | 'warning' | 'critical' | 'idle'
const TONE = {
  normal: { stroke: C.border, label: C.muted },
  idle: { stroke: C.border, label: C.muted },
  warning: { stroke: C.warn, label: C.warn },
  critical: { stroke: C.crit, label: C.crit },
}

/** Label data mengambang dengan garis penunjuk ke bagian ilustrasi. */
function Callout(props: {
  x: number
  y: number
  to: [number, number]
  ink: string
  name: string
  value: string
  detail: string
  tone: Tone
  badge?: string
}) {
  const { x, y, to, ink, name, value, detail, tone, badge } = props
  const w = 300
  const h = 112
  const t = TONE[tone]
  const anchorX = to[0] < x ? x : to[0] > x + w ? x + w : to[0]
  const anchorY = to[1] < y ? y : y + h
  return (
    <g>
      <path d={`M${anchorX} ${anchorY} L${to[0]} ${to[1]}`} stroke="#ffffff" strokeWidth={6} opacity={0.5} />
      <path d={`M${anchorX} ${anchorY} L${to[0]} ${to[1]}`} stroke={tone === 'critical' || tone === 'warning' ? t.stroke : '#21201c'} strokeWidth={2} />
      <circle cx={to[0]} cy={to[1]} r={7} fill="#ffffff" stroke={tone === 'critical' || tone === 'warning' ? t.stroke : '#21201c'} strokeWidth={3} />
      <rect x={x} y={y} width={w} height={h} rx={12} fill="#ffffff" opacity={0.96} stroke={t.stroke} strokeWidth={tone === 'critical' || tone === 'warning' ? 3 : 1.5} />
      <rect x={x + 18} y={y + 22} width={14} height={4} rx={2} fill={ink} />
      <text x={x + 40} y={y + 30} fontSize={20} fill={C.muted}>
        {name}
      </text>
      {badge && (
        <text x={x + w - 18} y={y + 30} fontSize={18} fontWeight={600} fill={t.label} textAnchor="end">
          {badge}
        </text>
      )}
      <text x={x + 18} y={y + 70} fontSize={36} fontFamily={MONO} fontWeight={500} fill={C.text}>
        {value}
      </text>
      <text x={x + 18} y={y + 98} fontSize={18} fill={C.muted}>
        {detail}
      </text>
    </g>
  )
}

const S = W / 760 // skala scene (viewBox 760×250) ke lebar kartu
const SCENE_H = 250 * S
// Titik pada ilustrasi gazebo (koordinat scene) tempat garis penunjuk berakhir
const POINT = {
  panel: [365 * S, 124 * S] as [number, number],
  battery: [478 * S, 218 * S] as [number, number],
  load: [338 * S, 170 * S] as [number, number],
}

function weatherBits(weather: WeatherData | null, when: Date) {
  const sun = sunTimes(when)
  return {
    sunrise: weather ? new Date(weather.sunrise) : sun.sunrise,
    sunset: weather ? new Date(weather.sunset) : sun.sunset,
    condition: (weather && isCondition(weather.current.condition) ? weather.current.condition : 'clear') as Condition,
    cloud: weather?.current.cloud_cover ?? 0,
  }
}

/** Kartu kondisi sekarang; bila `alert` diberikan, bagian yang bermasalah disorot. */
export function StatusCard({
  data,
  weather,
  alert,
  now,
  todayWh = 0,
}: {
  data: RealtimeData
  weather: WeatherData | null
  alert?: AlertItem
  now: Date
  todayWh?: number
}) {
  const w = weatherBits(weather, now)
  const f = flows(data)
  const causes = data.causes ?? []
  const levelOf = (prefix: string): Tone => {
    const c = causes.find((x) => x.metric.startsWith(prefix))
    if (alert?.metric.startsWith(prefix)) return alert.level
    return c ? (c.level === 'critical' ? 'critical' : 'warning') : 'normal'
  }
  const battTone = levelOf('baterai')
  const loadTone = levelOf('beban')
  const badge = (t: Tone) => (t === 'critical' ? 'Kritis' : t === 'warning' ? 'Peringatan' : undefined)
  const dir = batteryDirection(data.baterai.current)

  const headline = alert
    ? `${alert.level === 'critical' ? 'Kritis' : 'Peringatan'}: ${METRIC_LABEL[alert.metric] ?? alert.metric} ${formatAlertValue(alert.metric, alert.value)}`
    : data.system_status === 'normal'
      ? 'Sistem normal'
      : `${data.system_status === 'critical' ? 'Kritis' : 'Peringatan'}: ${causes.map((c) => METRIC_LABEL[c.metric] ?? c.metric).join(', ')}`
  const headTone: Tone = alert ? alert.level : data.system_status === 'normal' ? 'normal' : data.system_status

  return (
    <Frame>
      <svg x={0} y={0} width={W} height={SCENE_H}>
        <SkyScene now={now} sunrise={w.sunrise} sunset={w.sunset} condition={w.condition} cloudCover={w.cloud} site={siteFromData(data)} label="" />
      </svg>

      <Callout x={40} y={28} to={POINT.panel} ink={C.panel} name="Panel surya" value={formatPower(f.panelW)} detail={`${formatVoltage(data.panel.voltage)}, ${formatCurrent(data.panel.current)}`} tone={f.panelActive ? 'normal' : 'idle'} />
      <Callout
        x={W - 340}
        y={SCENE_H - 150}
        to={POINT.battery}
        ink={C.battery}
        name={`Aki, ${DIRECTION_LABEL[dir].toLowerCase()}`}
        value={formatVoltage(data.baterai.voltage)}
        detail={`${formatPower(data.baterai.power)}, ${formatCurrent(data.baterai.current)}`}
        tone={battTone}
        badge={badge(battTone)}
      />
      <Callout x={40} y={SCENE_H - 150} to={POINT.load} ink={C.load} name="Beban" value={formatPower(f.loadW)} detail={`${formatVoltage(data.beban.voltage)}, ${formatCurrent(data.beban.current)}`} tone={loadTone} badge={badge(loadTone)} />

      <rect x={0} y={SCENE_H} width={W} height={H - SCENE_H} fill={C.surface} />
      <line x1={0} y1={SCENE_H} x2={W} y2={SCENE_H} stroke={C.border} strokeWidth={2} />
      {headTone !== 'normal' && <rect x={40} y={SCENE_H + 34} width={8} height={44} rx={4} fill={headTone === 'critical' ? C.crit : C.warn} />}
      <text x={headTone !== 'normal' ? 64 : 40} y={SCENE_H + 66} fontSize={34} fontWeight={600} fill={headTone === 'critical' ? C.crit : headTone === 'warning' ? C.warn : C.ok}>
        {headline}
      </text>
      <text x={40} y={SCENE_H + 114} fontSize={26} fill={C.text}>
        {flowSentence(f)}
      </text>
      {/* Energi panel sejak tengah malam vs perkiraan dari cuaca: satu target, jadi progress bar */}
      <text x={40} y={SCENE_H + 170} fontSize={22} fill={C.muted}>
        Energi panel hari ini
        <tspan fontFamily={MONO} fontWeight={500} fill={C.text}>
          {`\u00a0\u00a0${formatEnergy(todayWh)}`}
        </tspan>
      </text>
      <text x={W - 40} y={SCENE_H + 170} fontSize={22} fill={C.muted} textAnchor="end">
        {weather
          ? `Perkiraan ${formatEnergy(weather.expected_wh_today)}, ${CONDITION_LABEL[w.condition].toLowerCase()}, ${formatNumber(weather.current.temperature, 0)} °C, awan ${formatNumber(weather.current.cloud_cover, 0)} %`
          : 'Data cuaca belum tersedia'}
      </text>
      <rect x={40} y={SCENE_H + 186} width={W - 80} height={10} rx={5} fill="#ebeae7" />
      {weather && weather.expected_wh_today > 0 && (
        <rect x={40} y={SCENE_H + 186} width={Math.max(10, (W - 80) * Math.min(1, todayWh / weather.expected_wh_today))} height={10} rx={5} fill={C.panel} />
      )}
      <line x1={40} y1={H - 82} x2={W - 40} y2={H - 82} stroke={C.border} strokeWidth={1.5} />
      <Footer when={new Date(data.last_updated)} />
    </Frame>
  )
}

/** Laporan harian: grafik daya hari ini + tiga angka utama. */
export function DailyCard({
  points,
  now,
  panelWh,
  loadWh,
  battMin,
  expectedWh,
  coverage,
  alerts,
}: {
  points: HistoryPoint[]
  now: Date
  panelWh: number
  loadWh: number
  battMin: number | null
  expectedWh: number | null
  coverage: number
  alerts: { warning: number; critical: number }
}) {
  const day0 = startOfWibDay(now).getTime()
  const sun = sunTimes(now)
  const cx = 40
  const cy = 296
  const cw = W - 80
  const ch = 290
  const maxW = Math.max(15, ...points.map((p) => Math.max(p.panel.power, p.beban.power, p.baterai.power)))
  const minW = Math.min(-10, ...points.map((p) => p.baterai.power))
  const X = (t: number) => cx + ((t - day0) / 86_400_000) * cw
  const Y = (v: number) => cy + ((maxW - v) / (maxW - minW)) * ch
  const series = (pick: (p: HistoryPoint) => number) => {
    let d = ''
    let prev = 0
    for (const p of points) {
      const t = new Date(p.timestamp).getTime()
      // Putus bila ada celah lebih dari 2 bucket, sama seperti grafik dashboard
      d += `${!d || t - prev > 10 * 60_000 ? 'M' : 'L'}${X(t).toFixed(1)} ${Y(pick(p)).toFixed(1)} `
      prev = t
    }
    return d
  }
  const area = points.length ? `${series((p) => p.panel.power)} L${X(new Date(points.at(-1)!.timestamp).getTime())} ${Y(0)} L${X(new Date(points[0]!.timestamp).getTime())} ${Y(0)} Z` : ''

  const stat = (x: number, label: string, value: string, ink: string, sub?: string) => (
    <g>
      <rect x={x} y={112} width={16} height={5} rx={2.5} fill={ink} />
      <text x={x + 26} y={120} fontSize={22} fill={C.muted}>
        {label}
      </text>
      <text x={x} y={176} fontSize={48} fontFamily={MONO} fontWeight={500} fill={C.text}>
        {value}
      </text>
      {sub && (
        <text x={x} y={210} fontSize={20} fill={C.muted}>
          {sub}
        </text>
      )}
    </g>
  )

  return (
    <Frame>
      <text x={40} y={68} fontSize={36} fontWeight={600} fill={C.text}>
        Laporan hari ini, {formatDate(now)}
      </text>
      {stat(40, 'Energi panel', formatEnergy(panelWh), C.panel, expectedWh !== null ? `Perkiraan cuaca ${formatEnergy(expectedWh)}` : undefined)}
      {stat(440, 'Energi beban', formatEnergy(loadWh), C.load, `Cakupan data ${formatNumber(coverage, 0)} %`)}
      {stat(840, 'Aki terendah', battMin === null ? '—' : formatVoltage(battMin), C.battery, `Alert: ${alerts.critical} kritis, ${alerts.warning} peringatan`)}

      <rect x={X(sun.sunrise.getTime())} y={cy} width={X(sun.sunset.getTime()) - X(sun.sunrise.getTime())} height={ch} fill="#f1f0ef" />
      {[0, 6, 12, 18, 24].map((h) => (
        <g key={h}>
          <text x={X(day0 + h * 3_600_000)} y={cy + ch + 34} fontSize={20} fill={C.muted} textAnchor={h === 0 ? 'start' : h === 24 ? 'end' : 'middle'}>
            {String(h).padStart(2, '0')}.00
          </text>
        </g>
      ))}
      <line x1={cx} y1={Y(0)} x2={cx + cw} y2={Y(0)} stroke="#bcbbb5" strokeWidth={1.5} />
      {area && <path d={area} fill={C.panel} opacity={0.12} />}
      <path d={series((p) => p.panel.power)} fill="none" stroke={C.panel} strokeWidth={3.5} strokeLinejoin="round" />
      <path d={series((p) => p.beban.power)} fill="none" stroke={C.load} strokeWidth={3} strokeLinejoin="round" />
      <path d={series((p) => p.baterai.power)} fill="none" stroke={C.battery} strokeWidth={3} strokeDasharray="8 6" strokeLinejoin="round" />
      <line x1={X(now.getTime())} y1={cy} x2={X(now.getTime())} y2={cy + ch} stroke={C.muted} strokeWidth={1.5} />
      {[
        ['Panel', C.panel, false],
        ['Beban', C.load, false],
        ['Aki (+ mengisi)', C.battery, true],
      ].map(([label, ink, dashed], i) => (
        <g key={String(label)}>
          <line x1={W - 620 + i * 200} y1={cy - 22} x2={W - 590 + i * 200} y2={cy - 22} stroke={String(ink)} strokeWidth={4} strokeDasharray={dashed ? '8 6' : undefined} />
          <text x={W - 580 + i * 200} y={cy - 15} fontSize={20} fill={C.muted}>
            {String(label)}
          </text>
        </g>
      ))}
      <text x={cx} y={cy - 15} fontSize={20} fill={C.muted}>
        Daya (W), area abu-abu = siang hari, {formatTime(now)} WIB
      </text>
      <Footer when={now} />
    </Frame>
  )
}
