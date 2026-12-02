import { useCallback } from 'react'
import type { HistoryPoint, ThresholdsConfig } from '../api/types'
import { formatDateTime, formatNumber, formatTime } from '../lib/format'
import { toSeries } from '../lib/history'
import { EChart, type chartColors } from './EChart'

type Colors = ReturnType<typeof chartColors>

const pair = (s: ReturnType<typeof toSeries>) => s.map((p) => [p.time, p.value])

/** Tooltip satu baris per seri, angka id-ID dengan satuan. */
function tooltipFormatter(unit: string, digits: number) {
  return (params: unknown) => {
    const list = params as { axisValue: number; marker: string; seriesName: string; value: [number, number | null] }[]
    if (!list.length) return ''
    const head = `<div style="margin-bottom:4px">${formatDateTime(new Date(list[0]!.axisValue))}</div>`
    const rows = list
      .filter((p) => p.value[1] !== null)
      .map(
        (p) =>
          `<div style="display:flex;gap:16px;justify-content:space-between">${p.marker}${p.seriesName}<span style="font-variant-numeric:tabular-nums">${formatNumber(p.value[1]!, digits)} ${unit}</span></div>`,
      )
      .join('')
    return head + rows
  }
}

const dayLabel = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' })
/** Rentang ≤ 1,5 hari: jam (12.00). Lebih panjang: tanggal (30 Nov), supaya label tidak semuanya "00.00". */
const timeAxis = (from: Date, to: Date) => (v: number) =>
  to.getTime() - from.getTime() > 36 * 3_600_000 ? dayLabel.format(new Date(v)) : formatTime(new Date(v))

type PowerChartProps = {
  points: HistoryPoint[]
  intervalMs: number
  from: Date
  to: Date
  label: string
  height?: number
  /** Pita siang hari (ciri khas grafik "Hari ini"). */
  daylight?: { sunrise: Date; sunset: Date }
  now?: Date
  /** Potensi panel dari prakiraan cuaca (W). */
  forecast?: { time: number; value: number }[]
}

/** Daya panel, beban, dan baterai bertanda (+ mengisi, − mengosongkan). */
export function PowerChart({ points, intervalMs, from, to, label, height = 280, daylight, now, forecast }: PowerChartProps) {
  const option = useCallback(
    (c: Colors) => ({
      grid: { left: 40, right: 16, top: 40, bottom: 28 },
      legend: { top: 0, right: 0, data: ['Panel', 'Beban', 'Baterai', ...(forecast ? ['Perkiraan panel'] : [])] },
      tooltip: { trigger: 'axis', formatter: tooltipFormatter('W', 2) },
      xAxis: {
        type: 'time',
        min: from.getTime(),
        max: to.getTime(),
        axisLabel: { formatter: timeAxis(from, to), hideOverlap: true },
      },
      yAxis: {
        type: 'value',
        name: 'W',
        nameLocation: 'end',
        nameGap: 14,
        nameTextStyle: { align: 'right', padding: [0, 8, 0, 0] },
        axisLabel: { formatter: (v: number) => formatNumber(v, 0) },
      },
      series: [
        {
          name: 'Panel',
          type: 'line',
          showSymbol: false,
          lineStyle: { width: 2, color: c.panel },
          itemStyle: { color: c.panel },
          areaStyle: { color: c.panel, opacity: 0.1 },
          data: pair(toSeries(points, intervalMs, (p) => p.panel.power)),
          markArea: daylight
            ? {
                silent: true,
                itemStyle: { color: c.surface2, opacity: 0.6 },
                label: { show: false },
                data: [[{ xAxis: daylight.sunrise.getTime() }, { xAxis: daylight.sunset.getTime() }]],
              }
            : undefined,
          markLine: now
            ? {
                silent: true,
                symbol: 'none',
                lineStyle: { color: c.muted, type: 'solid', width: 1 },
                label: { formatter: 'Sekarang', color: c.muted, fontSize: 12, position: 'end' },
                data: [{ xAxis: now.getTime() }],
              }
            : undefined,
        },
        {
          name: 'Beban',
          type: 'line',
          showSymbol: false,
          lineStyle: { width: 2, color: c.load },
          itemStyle: { color: c.load },
          data: pair(toSeries(points, intervalMs, (p) => p.beban.power)),
        },
        {
          name: 'Baterai',
          type: 'line',
          showSymbol: false,
          lineStyle: { width: 2, color: c.battery, type: [4, 3] },
          itemStyle: { color: c.battery },
          data: pair(toSeries(points, intervalMs, (p) => p.baterai.power)),
        },
        ...(forecast
          ? [
              {
                name: 'Perkiraan panel',
                type: 'line',
                showSymbol: false,
                smooth: true,
                lineStyle: { width: 1.5, color: c.panel, type: [1, 3], opacity: 0.9 },
                itemStyle: { color: c.panel },
                data: forecast.map((p) => [p.time, p.value]),
              },
            ]
          : []),
      ],
    }),
    [points, intervalMs, from, to, daylight, now, forecast],
  )
  return <EChart option={option} label={label} height={height} />
}

type BatteryChartProps = {
  points: HistoryPoint[]
  intervalMs: number
  from: Date
  to: Date
  thresholds: ThresholdsConfig | undefined
  metric: 'voltage' | 'current'
  label: string
}

/** Tegangan atau arus baterai dengan garis referensi ambang peringatan dan kritis. */
export function BatteryChart({ points, intervalMs, from, to, thresholds, metric, label }: BatteryChartProps) {
  const option = useCallback(
    (c: Colors) => {
      const t = thresholds?.baterai[metric === 'voltage' ? 'voltage_low' : 'discharge_current']
      const unit = metric === 'voltage' ? 'V' : 'mA'
      const digits = metric === 'voltage' ? 2 : 0
      const fmt = (v: number) => `${formatNumber(v, digits)} ${unit}`
      const pad = metric === 'voltage' ? 0.2 : 200
      return {
        grid: { left: 56, right: 16, top: 24, bottom: 32 },
        tooltip: { trigger: 'axis', formatter: tooltipFormatter(unit, digits) },
        xAxis: { type: 'time', min: from.getTime(), max: to.getTime(), axisLabel: { formatter: timeAxis(from, to), hideOverlap: true } },
        yAxis: {
          type: 'value',
          scale: true,
          // Batas bawah selalu memuat garis kritis (batas terendah) supaya posisi data terhadap batas terlihat.
          min: t ? (v: { min: number }) => Math.min(v.min, t.critical) - pad : undefined,
          name: unit,
          nameLocation: 'end',
          axisLabel: { formatter: (v: number) => formatNumber(v, metric === 'voltage' ? 1 : 0) },
        },
        series: [
          {
            name: metric === 'voltage' ? 'Tegangan baterai' : 'Arus baterai',
            type: 'line',
            showSymbol: false,
            lineStyle: { width: 2, color: c.battery, type: [4, 3] },
            itemStyle: { color: c.battery },
            data: pair(toSeries(points, intervalMs, (p) => (metric === 'voltage' ? p.baterai.voltage : p.baterai.current))),
            markLine: t
              ? {
                  silent: true,
                  symbol: 'none',
                  data: [
                    {
                      yAxis: t.warning,
                      lineStyle: { color: c.warn, type: [2, 4], width: 1.5 },
                      label: { formatter: `Batas peringatan ${fmt(t.warning)}`, color: c.warn, position: 'insideStartTop', fontSize: 12 },
                    },
                    {
                      yAxis: t.critical,
                      lineStyle: { color: c.crit, type: [2, 4], width: 1.5 },
                      label: { formatter: `Batas kritis ${fmt(t.critical)}`, color: c.crit, position: 'insideStartBottom', fontSize: 12 },
                    },
                  ],
                }
              : undefined,
          },
        ],
      }
    },
    [points, intervalMs, from, to, thresholds, metric],
  )
  return <EChart option={option} label={label} height={240} />
}

export type DailyBar = { day: string; panelWh: number; loadWh: number; coverage: number }

/** Batang Wh panel vs beban per hari WIB. */
export function DailyEnergyChart({ days, label }: { days: DailyBar[]; label: string }) {
  const option = useCallback(
    (c: Colors) => ({
      grid: { left: 48, right: 16, top: 32, bottom: 32 },
      legend: { top: 0, left: 0 },
      tooltip: {
        trigger: 'axis',
        formatter: (params: unknown) => {
          const list = params as { dataIndex: number; marker: string; seriesName: string; value: number }[]
          const d = days[list[0]?.dataIndex ?? 0]
          if (!d) return ''
          return (
            `<div style="margin-bottom:4px">${d.day}</div>` +
            list.map((p) => `<div>${p.marker}${p.seriesName} ${formatNumber(p.value, 1)} Wh</div>`).join('') +
            `<div style="margin-top:4px">Cakupan data ${formatNumber(d.coverage, 0)} %</div>`
          )
        },
      },
      xAxis: { type: 'category', data: days.map((d) => d.day.slice(8, 10) + '/' + d.day.slice(5, 7)) },
      yAxis: { type: 'value', name: 'Wh', axisLabel: { formatter: (v: number) => formatNumber(v, 0) } },
      series: [
        { name: 'Panel', type: 'bar', barMaxWidth: 16, itemStyle: { color: c.panel, borderRadius: [2, 2, 0, 0] }, data: days.map((d) => d.panelWh) },
        { name: 'Beban', type: 'bar', barMaxWidth: 16, itemStyle: { color: c.load, borderRadius: [2, 2, 0, 0] }, data: days.map((d) => d.loadWh) },
      ],
    }),
    [days],
  )
  return <EChart option={option} label={label} height={240} />
}
