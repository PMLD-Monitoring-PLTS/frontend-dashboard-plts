import { useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { BarChart, LineChart } from 'echarts/charts'
import {
  AriaComponent,
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TooltipComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { usePrefs } from '../lib/prefs'

echarts.use([
  LineChart,
  BarChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  MarkLineComponent,
  MarkAreaComponent,
  AriaComponent,
  CanvasRenderer,
])

export type EChartsOption = echarts.EChartsCoreOption

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

/** Warna token untuk opsi seri (tema ECharts tidak bisa membaca CSS variable sendiri). */
export function chartColors() {
  return {
    panel: css('--chart-panel'),
    load: css('--chart-load'),
    battery: css('--chart-battery'),
    text: css('--text'),
    muted: css('--text-muted'),
    faint: css('--text-faint'),
    grid: css('--grid'),
    axis: css('--border-strong'),
    surface: css('--surface'),
    surface2: css('--surface-2'),
    border: css('--border'),
    warn: css('--warn'),
    crit: css('--crit'),
  }
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function buildTheme() {
  const c = chartColors()
  const axis = {
    axisLine: { lineStyle: { color: c.axis } },
    axisTick: { show: false },
    axisLabel: { color: c.muted, fontSize: 12 },
    splitLine: { lineStyle: { color: c.grid, type: 'dashed' } },
    nameTextStyle: { color: c.muted, fontSize: 12 },
  }
  return {
    color: [c.panel, c.load, c.battery],
    backgroundColor: 'transparent',
    textStyle: { fontFamily: "'IBM Plex Sans Variable', system-ui, sans-serif", color: c.text },
    animation: !reducedMotion(),
    timeAxis: { ...axis, splitLine: { show: false } },
    valueAxis: axis,
    categoryAxis: { ...axis, splitLine: { show: false } },
    legend: { textStyle: { color: c.muted, fontSize: 13 }, icon: 'roundRect', itemWidth: 12, itemHeight: 3 },
    tooltip: {
      backgroundColor: c.surface,
      borderColor: c.border,
      borderWidth: 1,
      textStyle: { color: c.text, fontSize: 13 },
      extraCssText: 'box-shadow: 0 2px 8px rgba(0,0,0,0.08); border-radius: 6px;',
      axisPointer: { lineStyle: { color: c.axis }, crossStyle: { color: c.axis } },
    },
  }
}

type Props = {
  /** Dibangun ulang saat tema berubah, jadi warna dari chartColors() selalu sesuai. */
  option: (colors: ReturnType<typeof chartColors>) => EChartsOption
  /** Deskripsi singkat untuk pembaca layar. */
  label: string
  height: number
}

export function EChart({ option, label, height }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const chart = useRef<echarts.ECharts | null>(null)
  const { theme } = usePrefs()

  useEffect(() => {
    if (!el.current) return
    const instance = echarts.init(el.current, buildTheme(), { renderer: 'canvas' })
    chart.current = instance
    const ro = new ResizeObserver(() => instance.resize())
    ro.observe(el.current)
    return () => {
      ro.disconnect()
      instance.dispose()
      chart.current = null
    }
  }, [])

  useEffect(() => {
    const instance = chart.current
    if (!instance) return
    // Font self-host dimuat async; canvas perlu digambar ulang setelah siap.
    let cancelled = false
    instance.setTheme(buildTheme())
    instance.setOption({ aria: { enabled: true, label: { description: label } }, ...option(chartColors()) }, { notMerge: true })
    void document.fonts.ready.then(() => {
      if (!cancelled) instance.resize()
    })
    return () => {
      cancelled = true
    }
  }, [option, label, theme])

  return <div ref={el} role="img" aria-label={label} style={{ height }} className="w-full" />
}
