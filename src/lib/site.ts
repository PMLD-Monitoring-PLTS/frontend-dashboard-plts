import type { RealtimeData } from '../api/types'
import type { SiteState } from '../components/SkyScene'

/** Keadaan gazebo dari data asli: lampu ≈ 3 W, HP ≈ 5 W (lihat profil beban simulator). */
export function siteFromData(d: RealtimeData | null): SiteState | null {
  if (!d) return null
  const voltage = d.causes?.find((c) => c.metric === 'baterai.voltage')
  return {
    charging: d.baterai.current > 100,
    lampOn: d.beban.power >= 2.5,
    phoneCharging: d.beban.power >= 6,
    battery: voltage ? (voltage.level === 'critical' ? 'critical' : 'warning') : 'ok',
  }
}

