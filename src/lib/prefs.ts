import { useSyncExternalStore } from 'react'

// Pengaturan tampilan: hanya berlaku di browser ini (localStorage), kecuali `paused` yang sengaja tidak disimpan.
export type BatteryChemistry = 'unknown' | 'lead-acid' | 'lifepo4'
export type Theme = 'light' | 'dark'
export type Prefs = { chemistry: BatteryChemistry; pollMs: 30_000 | 60_000; theme: Theme; paused: boolean }

const KEY = 'solarpulse.prefs'
// Terang secara default (dipakai di luar ruangan); gelap hanya lewat pilihan manual.
const DEFAULTS: Prefs = { chemistry: 'unknown', pollMs: 30_000, theme: 'light', paused: false }

function load(): Prefs {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>
    return {
      chemistry: ['unknown', 'lead-acid', 'lifepo4'].includes(saved.chemistry as string)
        ? (saved.chemistry as BatteryChemistry)
        : DEFAULTS.chemistry,
      pollMs: saved.pollMs === 60_000 ? 60_000 : 30_000,
      theme: saved.theme === 'dark' ? 'dark' : 'light',
      paused: false,
    }
  } catch {
    return DEFAULTS
  }
}

let prefs = load()
const listeners = new Set<() => void>()

export function setPrefs(patch: Partial<Prefs>) {
  prefs = { ...prefs, ...patch }
  try {
    // public/theme-init.js membaca key yang sama sebelum render
    localStorage.setItem(KEY, JSON.stringify({ chemistry: prefs.chemistry, pollMs: prefs.pollMs, theme: prefs.theme }))
  } catch {
    // diabaikan: pengaturan tetap berlaku sampai tab ditutup
  }
  if (prefs.theme === 'dark') document.documentElement.dataset.theme = 'dark'
  else delete document.documentElement.dataset.theme
  for (const l of listeners) l()
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const usePrefs = () => useSyncExternalStore(subscribe, () => prefs)
