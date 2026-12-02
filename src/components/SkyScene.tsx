import { useId } from 'react'
import { arcPosition, cloudCount, gloom, mix, skyColors, skyPhase, type Condition } from '../lib/sky'

type Props = {
  now: Date
  sunrise: Date
  sunset: Date
  condition: Condition
  cloudCover: number
  /** Kondisi sistem dari data; null bila data tidak segar (elemen tampil netral). */
  site: SiteState | null
  label: string
}

export type SiteState = {
  /** Panel sedang mengisi aki (arus aki positif). */
  charging: boolean
  /** Beban lampu menyala. */
  lampOn: boolean
  /** Beban isi daya HP aktif. */
  phoneCharging: boolean
  /** Level aki dari tegangan terhadap batas peringatan/kritis. */
  battery: 'ok' | 'warning' | 'critical'
}

const W = 760
const H = 250
// Kamera agak tinggi (sudut 3/4 dari atas): cakrawala di 60 % tinggi, tanah terlihat luas
const HORIZON = 150

// Posisi awan tetap supaya tidak melompat setiap render
const CLOUD_SLOTS = [
  [110, 70, 1],
  [300, 48, 0.8],
  [510, 78, 1.1],
  [665, 46, 0.75],
  [200, 110, 0.9],
] as const
const STARS = Array.from({ length: 16 }, (_, i) => [(i * 149 + 31) % W, 18 + ((i * 53) % 110), i % 3 === 0 ? 1.4 : 0.9])

/**
 * Ilustrasi langit di lokasi PLTS: matahari/bulan mengikuti jam terbit–terbenam,
 * warna langit dan awan mengikuti cuaca. Ini satu-satunya bagian dekoratif di dashboard.
 */
export function SkyScene({ now, sunrise, sunset, condition, cloudCover, site, label }: Props) {
  const id = useId()
  const phase = skyPhase(now, sunrise, sunset)
  const g = gloom(condition, cloudCover)
  const [top, bottom] = skyColors(phase, g)
  const { body, f } = arcPosition(now, sunrise, sunset)
  const bx = 50 + (W - 100) * f
  const by = HORIZON - 118 * Math.sin(Math.PI * f)
  const night = phase === 'night'
  const clouds = Math.max(cloudCount(cloudCover), condition === 'rain' || condition === 'storm' ? 4 : condition === 'drizzle' ? 3 : 0)
  const cloudFill = night ? mix('#3a4150', '#2a2f38', g) : mix('#ffffff', '#8e969f', g)
  const drops = condition === 'storm' ? 70 : condition === 'rain' ? 46 : condition === 'drizzle' ? 22 : 0
  const ground = night ? '#1f2a22' : mix('#7d9a5e', '#5e6f52', g)
  // Benda langit tertutup awan tebal: tetap digambar tapi pudar
  const bodyOpacity = 1 - g * 0.65

  return (
    // Rasio tetap (tanpa crop) supaya matahari di posisi mana pun selalu terlihat
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="1" stopColor={bottom} />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />

      {night && g < 0.6 &&
        STARS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#e9edf5" opacity={0.7 - g} />)}

      {body === 'sun' ? (
        <circle cx={bx} cy={by} r={18} fill="#f4c542" opacity={bodyOpacity} />
      ) : (
        <g opacity={bodyOpacity}>
          <circle cx={bx} cy={by} r={12} fill="#ecebe4" />
          <circle cx={bx + 5} cy={by - 3} r={10} fill={top} opacity={0.9} />
        </g>
      )}

      {CLOUD_SLOTS.slice(0, clouds).map(([x, y, s], i) => (
        <g key={i} className="sky-drift" style={{ animationDuration: `${40 + i * 9}s` }} transform={`translate(${x} ${y}) scale(${s})`}>
          <ellipse cx={0} cy={0} rx={44} ry={16} fill={cloudFill} />
          <ellipse cx={-18} cy={-10} rx={20} ry={15} fill={cloudFill} />
          <ellipse cx={12} cy={-14} rx={24} ry={18} fill={cloudFill} />
        </g>
      ))}

      {/* Tanah */}
      {/* Bukit jauh lebih pucat (tertutup udara), lalu tanah yang makin gelap ke depan */}
      <path d={`M0 ${HORIZON - 4} Q140 ${HORIZON - 26} 300 ${HORIZON - 8} T600 ${HORIZON - 14} T${W} ${HORIZON - 10} V${HORIZON + 10} H0 Z`} fill={mix(ground, bottom, 0.45)} />
      <linearGradient id={`${id}-ground`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={mix(ground, bottom, 0.15)} />
        <stop offset="1" stopColor={mix(ground, '#000000', 0.18)} />
      </linearGradient>
      <path d={`M0 ${HORIZON} Q200 ${HORIZON - 6} 380 ${HORIZON - 1} T${W} ${HORIZON - 3} V${H} H0 Z`} fill={`url(#${id}-ground)`} />

      <Tree x={612} y={176} night={night} g={g} />
      <GazeboArt cx={W / 2 - 20} cy={204} night={night} skyTint={top} site={site} shadowShift={body === 'sun' ? (0.5 - f) * 50 : 0} />

      {drops > 0 &&
        Array.from({ length: drops }, (_, i) => {
          const x = (i * 97 + 13) % W
          const y = (i * 61) % 180
          return (
            <line
              key={i}
              className="sky-rain"
              style={{ animationDelay: `${-(i % 10) / 10}s`, animationDuration: condition === 'storm' ? '0.5s' : '0.8s' }}
              x1={x}
              y1={y}
              x2={x - (condition === 'storm' ? 6 : 3)}
              y2={y + (condition === 'drizzle' ? 8 : 14)}
              stroke={night ? '#9aa8b8' : '#e8eef4'}
              strokeWidth={condition === 'drizzle' ? 1 : 1.4}
              opacity={0.75}
            />
          )
        })}
    </svg>
  )
}

type Pt = [number, number]
const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const pts = (...p: Pt[]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

const OUTLINE = '#233041'

const expand = (quad: Pt[], k: number): Pt[] => {
  const c: Pt = [quad.reduce((a, p) => a + p[0], 0) / 4, quad.reduce((a, p) => a + p[1], 0) / 4]
  return quad.map((p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k])
}
const up = (p: Pt, h: number): Pt => [p[0], p[1] - h]
/** Bilinear di dalam segi empat [depan-kiri, depan-kanan, belakang-kanan, belakang-kiri]; v 0 = belakang. */
const inQuad = ([A, B, C, D]: Pt[], u: number, v: number): Pt => lerp(lerp(D!, C!, u), lerp(A!, B!, u), v)

/** Pohon kartun di belakang kanan, pengisi komposisi. */
function Tree({ x, y, night, g }: { x: number; y: number; night: boolean; g: number }) {
  const leaf = night ? '#1f2f25' : mix('#5f8f4e', '#4d6650', g)
  const leafDark = night ? '#18241d' : mix('#4c7a3e', '#3f5642', g)
  const trunk = night ? '#2b2420' : '#7a5a3f'
  return (
    <g stroke={OUTLINE} strokeWidth={2.5} strokeLinejoin="round">
      <ellipse cx={x + 4} cy={y + 4} rx={34} ry={6} fill="#000" opacity={night ? 0.1 : 0.15} stroke="none" />
      <path d={`M${x - 6} ${y} L${x - 4} ${y - 44} L${x + 4} ${y - 44} L${x + 6} ${y} Z`} fill={trunk} />
      <circle cx={x - 20} cy={y - 56} r={22} fill={leafDark} />
      <circle cx={x + 18} cy={y - 60} r={24} fill={leafDark} />
      <circle cx={x} cy={y - 78} r={28} fill={leaf} />
    </g>
  )
}

/**
 * Gazebo kartun 2.5D dengan panel surya di atap, dilihat serong dari atas.
 * Lampu, HP, kotak aki, dan kabel mengikuti data sistem (site); tanpa data semuanya netral.
 */
function GazeboArt({
  cx,
  cy,
  night,
  skyTint,
  site,
  shadowShift,
}: {
  cx: number
  cy: number
  night: boolean
  skyTint: string
  site: SiteState | null
  shadowShift: number
}) {
  const shade = (day: string, dark: string) => (night ? mix(day, dark, 0.72) : day)
  // Tapak gazebo di tanah (jajaran genjang karena diputar ~20° terhadap kamera)
  const foot: Pt[] = [
    [cx - 96, cy + 14],
    [cx + 64, cy + 30],
    [cx + 104, cy - 8],
    [cx - 56, cy - 24],
  ]
  const DECK = 8
  const deck = foot.map((p) => up(p, DECK))
  const posts = expand(foot, 0.86)
  const FRONT_H = DECK + 60
  const BACK_H = DECK + 84
  const postTop = posts.map((p, i) => up(p, i < 2 ? FRONT_H : BACK_H))
  // Atap satu bidang miring ke depan, menjorok keluar (overhang)
  const roof = expand(foot, 1.14).map((p, i) => up(p, i < 2 ? FRONT_H + 2 : BACK_H + 4))
  const R = 6
  const roofDown = (p: Pt): Pt => [p[0], p[1] + R]
  const [RA, RB, RC, RD] = roof as [Pt, Pt, Pt, Pt]

  const wood = shade('#b9895c', '#3a2e24')
  const woodDark = shade('#93694a', '#2c231c')
  const deckTop = shade('#caa073', '#40342a')
  const roofTop = shade('#7c4b3a', '#2e2220')
  const roofFront = shade('#5f392d', '#251b19')
  const roofSide = shade('#4f2f25', '#1f1716')

  // Panel surya menempel di atap
  const panel: Pt[] = [inQuad(roof, 0.1, 0.92), inQuad(roof, 0.9, 0.92), inQuad(roof, 0.9, 0.1), inQuad(roof, 0.1, 0.1)].map((p) => up(p, 3))
  const P = 4
  const cellBase = night ? '#18283e' : site?.charging ? '#2f63a6' : '#284a76'
  const cell = mix(cellBase, skyTint, night ? 0.1 : 0.18)
  const cellLine = night ? '#3c5375' : '#8fb2d8'
  const at = (u: number, v: number) => inQuad(panel, 0.04 + u * 0.92, 0.07 + v * 0.86)
  const cells: Pt[][] = []
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 7; c++) {
      const e = 0.01
      cells.push([at(c / 7 + e, r / 3 + e * 2), at((c + 1) / 7 - e, r / 3 + e * 2), at((c + 1) / 7 - e, (r + 1) / 3 - e * 2), at(c / 7 + e, (r + 1) / 3 - e * 2)])
    }

  // Lampu tergantung di balok depan, meja di tengah lantai
  const lamp = lerp(up(posts[0]!, FRONT_H - 10), up(posts[1]!, FRONT_H - 10), 0.48)
  const table = inQuad(deck, 0.46, 0.62)
  const lampOn = site?.lampOn ?? false
  const battColor = !site ? '#8d949c' : site.battery === 'critical' ? '#d9434b' : site.battery === 'warning' ? '#e3a33a' : '#4caf7d'
  const battBars = !site ? 0 : site.battery === 'critical' ? 1 : site.battery === 'warning' ? 2 : 3

  // Kotak aki + SCC di tanah, kanan depan gazebo
  const box: Pt = [cx + 104, cy + 26]
  const bw = 28
  const bh = 22
  const bd = 10

  const shadow = expand(foot, 1.1).map(([x, y]): Pt => [x + shadowShift + 8, y + 4])
  const postLine = (top: Pt, bottom: Pt, i: number) => (
    <g key={i}>
      <path d={`M${top[0]} ${top[1]} L${bottom[0]} ${bottom[1]}`} stroke={OUTLINE} strokeWidth={8} strokeLinecap="round" />
      <path d={`M${top[0]} ${top[1]} L${bottom[0]} ${bottom[1]}`} stroke={wood} strokeWidth={5} strokeLinecap="round" />
    </g>
  )
  // Kabel dari tepi atap kanan depan turun ke kotak aki
  const cableFrom = up(RB, -R)
  const cable = `M${cableFrom[0]} ${cableFrom[1]} C${cableFrom[0] + 18} ${cableFrom[1] + 20}, ${box[0] - 4} ${box[1] - bh - 30}, ${box[0] + bw / 2} ${box[1] - bh - bd / 2}`

  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <polygon points={pts(...shadow)} fill="#000" opacity={night ? 0.1 : 0.18} />

      {/* Lantai panggung */}
      <polygon points={pts(foot[0]!, foot[1]!, deck[1]!, deck[0]!)} fill={woodDark} stroke={OUTLINE} strokeWidth={2.5} />
      <polygon points={pts(foot[1]!, foot[2]!, deck[2]!, deck[1]!)} fill={woodDark} stroke={OUTLINE} strokeWidth={2.5} />
      <polygon points={pts(...deck)} fill={deckTop} stroke={OUTLINE} strokeWidth={2.5} />

      {/* Tiang belakang */}
      {[2, 3].map((i) => postLine(postTop[i]!, up(posts[i]!, DECK), i))}

      {/* Cahaya lampu di lantai: hanya saat beban lampu menyala */}
      {lampOn && (
        <polygon
          points={pts(lamp, inQuad(deck, 0.2, 0.95), inQuad(deck, 0.78, 0.98), lamp)}
          fill="#ffd27a"
          opacity={night ? 0.28 : 0.12}
        />
      )}

      {/* Meja dan HP */}
      <g>
        <path d={`M${table[0] - 14} ${table[1]} L${table[0] - 14} ${table[1] - 16} M${table[0] + 14} ${table[1] + 3} L${table[0] + 14} ${table[1] - 13}`} stroke={OUTLINE} strokeWidth={4} />
        <polygon points={pts([table[0] - 22, table[1] - 16], [table[0] + 20, table[1] - 11], [table[0] + 26, table[1] - 19], [table[0] - 16, table[1] - 24])} fill={wood} stroke={OUTLINE} strokeWidth={2} />
        {site?.phoneCharging && (
          <g>
            {/* HP diisi: layar menyala dan kabel ke tiang */}
            <polygon points={pts([table[0] - 9, table[1] - 17], [table[0] + 7, table[1] - 14], [table[0] + 12, table[1] - 19], [table[0] - 4, table[1] - 22])} fill="#9fd3ff" stroke={OUTLINE} strokeWidth={1.8} />
            <path d={`M${table[0] + 12} ${table[1] - 17} Q${table[0] + 30} ${table[1] - 14} ${table[0] + 34} ${table[1] - 30}`} stroke="#f4c542" strokeWidth={1.6} fill="none" />
          </g>
        )}
      </g>

      {/* Tiang depan */}
      {[0, 1].map((i) => postLine(postTop[i]!, up(posts[i]!, DECK), i))}

      {/* Lampu */}
      <path d={`M${lamp[0]} ${lamp[1] - 12} L${lamp[0]} ${lamp[1] - 4}`} stroke={OUTLINE} strokeWidth={1.5} />
      <circle cx={lamp[0]} cy={lamp[1]} r={5} fill={lampOn ? '#ffd27a' : shade('#e4e6e9', '#4a515c')} stroke={OUTLINE} strokeWidth={2} />

      {/* Atap */}
      <polygon points={pts(RB, RC, roofDown(RC), roofDown(RB))} fill={roofSide} stroke={OUTLINE} strokeWidth={2.5} />
      <polygon points={pts(RA, RB, roofDown(RB), roofDown(RA))} fill={roofFront} stroke={OUTLINE} strokeWidth={2.5} />
      <polygon points={pts(RA, RB, RC, RD)} fill={roofTop} stroke={OUTLINE} strokeWidth={2.5} />

      {/* Panel surya */}
      <polygon points={pts(panel[1]!, panel[2]!, [panel[2]![0], panel[2]![1] + P], [panel[1]![0], panel[1]![1] + P])} fill={shade('#8e97a2', '#252b34')} stroke={OUTLINE} strokeWidth={2} />
      <polygon points={pts(panel[0]!, panel[1]!, [panel[1]![0], panel[1]![1] + P], [panel[0]![0], panel[0]![1] + P])} fill={shade('#aeb6c0', '#2c333e')} stroke={OUTLINE} strokeWidth={2} />
      <polygon points={pts(...panel)} fill={shade('#e6eaef', '#3a4250')} stroke={OUTLINE} strokeWidth={2} />
      {cells.map((q, i) => (
        <polygon key={i} points={pts(...q)} fill={cell} stroke={cellLine} strokeWidth={0.6} />
      ))}
      <polygon points={pts(at(0.18, 0), at(0.3, 0), at(0.2, 1), at(0.08, 1))} fill="#fff" opacity={night ? 0.05 : 0.2} />
      <polygon points={pts(at(0.36, 0), at(0.4, 0), at(0.3, 1), at(0.26, 1))} fill="#fff" opacity={night ? 0.04 : 0.14} />

      {/* Kabel panel → aki; titik bergerak hanya saat panel mengisi */}
      <path d={cable} stroke={OUTLINE} strokeWidth={3.5} fill="none" />
      <path d={cable} stroke={site?.charging ? '#f4c542' : shade('#5b636e', '#2a3038')} strokeWidth={1.6} fill="none" strokeDasharray={site?.charging ? '3 5' : undefined} className={site?.charging ? 'flow-dash' : undefined} />

      {/* Kotak aki + SCC dengan level tegangan */}
      <g>
        <polygon points={pts(box, [box[0] + bw, box[1] + 6], [box[0] + bw, box[1] + 6 - bh], [box[0], box[1] - bh])} fill={shade('#d9dde2', '#353c46')} stroke={OUTLINE} strokeWidth={2.5} />
        <polygon points={pts([box[0] + bw, box[1] + 6], [box[0] + bw + bd, box[1] - 2], [box[0] + bw + bd, box[1] - 2 - bh], [box[0] + bw, box[1] + 6 - bh])} fill={shade('#b3b9c1', '#2b313a')} stroke={OUTLINE} strokeWidth={2.5} />
        <polygon points={pts([box[0], box[1] - bh], [box[0] + bw, box[1] + 6 - bh], [box[0] + bw + bd, box[1] - 2 - bh], [box[0] + bd, box[1] - 8 - bh])} fill={shade('#eef0f3', '#3e4651')} stroke={OUTLINE} strokeWidth={2.5} />
        {/* Tiga bar level di muka depan kotak, mengikuti kemiringan muka */}
        {[0, 1, 2].map((i) => {
          const x0 = box[0] + 5 + i * 7
          const slope = 6 / bw
          const y0 = box[1] - bh + 7 + (x0 - box[0]) * slope
          return (
            <polygon
              key={i}
              points={pts([x0, y0], [x0 + 5, y0 + 5 * slope], [x0 + 5, y0 + 9 + 5 * slope], [x0, y0 + 9])}
              fill={i < battBars ? battColor : shade('#c3c8ce', '#2b313a')}
              stroke={OUTLINE}
              strokeWidth={1}
            />
          )
        })}
      </g>
    </g>
  )
}
