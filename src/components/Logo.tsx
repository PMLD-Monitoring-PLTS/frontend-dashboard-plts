import { useId } from 'react'

/**
 * Logo SolarPulse: matahari terbit (Solar) di atas cakrawala yang berdenyut (Pulse).
 * Puncak denyut memotong matahari lewat mask, jadi celahnya tetap rapi di latar terang maupun gelap.
 */
export function Logo({ size = 24 }: { size?: number }) {
  const mask = useId()
  const pulse = 'M9.2 16.5l1.6-5.2 2.2 8 1.4-2.8'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <mask id={mask}>
        <rect width={24} height={24} fill="#fff" />
        <path d={pulse} fill="none" stroke="#000" strokeWidth={3.8} strokeLinecap="round" strokeLinejoin="round" />
      </mask>
      <path d="M3.5 14.6a8.5 8.5 0 0 1 17 0z" fill="var(--chart-panel)" mask={`url(#${mask})`} />
      <path d={`M1.5 16.5H9.2l1.6-5.2 2.2 8 1.4-2.8h8.1`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
