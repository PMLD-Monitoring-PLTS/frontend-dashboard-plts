import { BatteryMedium, Lightbulb, Sun, type LucideIcon } from 'lucide-react'
import type { RealtimeData } from '../api/types'
import { DIRECTION_LABEL, batteryDirection } from '../lib/battery'
import { flows, flowSentence, strokeFor, type Flows } from '../lib/flow'
import type { ElectricalReading } from '../api/types'
import { formatCurrent, formatNumber, formatVoltage } from '../lib/format'

type Props = { data: RealtimeData; live: boolean; muted: boolean }

const INK = {
  panel: 'var(--chart-panel)',
  load: 'var(--chart-load)',
  battery: 'var(--chart-battery)',
}
const IDLE = 'var(--border-strong)'
// Periode pola titik = 8, dan animasi flow-dash menggeser 16: titik bergerak mulus tanpa loncat
const DOTS = '0.5 7.5'

/** Panel → Aki → Beban dengan satu kalimat penjelasan; titik bergerak hanya saat ada daya dan data segar. */
export function EnergyFlow(props: Props) {
  const f = flows(props.data)
  return (
    <div className={props.muted ? 'opacity-60' : ''}>
      <p className="mb-5 max-w-prose text-md">{flowSentence(f)}</p>
      <FlowLinear {...props} f={f} />
    </div>
  )
}

const signed = (w: number) => `${w > 0 ? '+' : ''}${formatNumber(w, 2)}`

function FlowLinear({ data, live, f }: Props & { f: Flows }) {
  const dir = batteryDirection(data.baterai.current)
  return (
    <div className="grid items-start gap-2 md:grid-cols-[1fr_minmax(48px,0.6fr)_1fr_minmax(48px,0.6fr)_1fr]">
      <LinearNode icon={Sun} ink={INK.panel} active={f.panelActive} name="Panel surya" value={`${formatNumber(f.panelW, 2)} W`} reading={data.panel} />
      <Arrow active={f.panelActive} live={live} ink={INK.panel} watts={f.panelW} />
      <LinearNode
        icon={BatteryMedium}
        ink={INK.battery}
        active={f.battery !== 'idle'}
        name={`Aki, ${DIRECTION_LABEL[dir].toLowerCase()}`}
        value={`${signed(data.baterai.power)} W`}
        reading={data.baterai}
      />
      <Arrow active={f.loadActive} live={live} ink={INK.load} watts={f.loadW} />
      <LinearNode icon={Lightbulb} ink={INK.load} active={f.loadActive} name="Beban" value={`${formatNumber(f.loadW, 2)} W`} reading={data.beban} />
    </div>
  )
}

function LinearNode({
  icon: Icon,
  ink,
  active,
  name,
  value,
  reading,
}: {
  icon: LucideIcon
  ink: string
  active: boolean
  name: string
  value: string
  reading: ElectricalReading
}) {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <span className="grid size-14 place-items-center rounded-full border-[3px] bg-surface" style={{ borderColor: active ? ink : IDLE }}>
        <Icon size={24} strokeWidth={1.75} color={active ? ink : 'var(--text-muted)'} aria-hidden />
      </span>
      <span className="mt-1 text-sm text-muted">{name}</span>
      <span className="font-mono text-xl font-medium">{value}</span>
      {/* Label menempel di atas nilainya; satu sumbu tengah untuk seluruh node */}
      <dl className="mt-2 flex justify-center gap-6">
        <div>
          <dt className="text-xs text-muted">Tegangan</dt>
          <dd className="text-sm">{formatVoltage(reading.voltage)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Arus</dt>
          <dd className="text-sm">{formatCurrent(reading.current)}</dd>
        </div>
      </dl>
    </div>
  )
}

function Arrow({ active, live, ink, watts }: { active: boolean; live: boolean; ink: string; watts: number }) {
  const w = active ? strokeFor(watts) : 1.5
  const color = active ? ink : IDLE
  const dash = active ? DOTS : '4 6'
  const anim = active && live ? 'flow-dash' : undefined
  return (
    <div className="flex h-10 items-center justify-center md:h-14" aria-hidden>
      <svg className="h-full w-6 md:hidden" viewBox="0 0 24 40">
        <path d="M12 2 L12 30" stroke={color} strokeWidth={w} strokeLinecap="round" strokeDasharray={dash} className={anim} />
        <path d="M6 28 L12 36 L18 28" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <svg className="hidden h-6 w-full md:block" viewBox="0 0 100 24" preserveAspectRatio="none">
        <path d="M2 12 L88 12" stroke={color} strokeWidth={w} strokeLinecap="round" strokeDasharray={dash} className={anim} vectorEffect="non-scaling-stroke" />
        <path d="M86 5 L96 12 L86 19" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  )
}
