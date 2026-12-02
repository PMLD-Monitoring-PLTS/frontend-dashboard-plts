// Token di memori, dicerminkan ke sessionStorage (bukan localStorage, sesuai OWASP)
// supaya bertahan saat reload di tab yang sama.
const STORAGE_KEY = 'solarpulse.session'

export type Session = { token: string; exp: number }

let current: Session | null = null
const listeners = new Set<() => void>()

/** Ambil `exp` (detik) dari payload JWT tanpa verifikasi; verifikasi tetap di server. */
export function decodeExp(token: string): number | null {
  const part = token.split('.')[1]
  if (!part) return null
  try {
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'))
    const exp = (JSON.parse(json) as { exp?: unknown }).exp
    return typeof exp === 'number' ? exp : null
  } catch {
    return null
  }
}

const isExpired = (s: Session, now = Date.now()) => s.exp * 1000 <= now

function emit() {
  for (const l of listeners) l()
}

function persist(s: Session | null) {
  try {
    if (s) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(s))
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage bisa diblokir (mode privat); sesi tetap jalan di memori.
  }
}

export function loadSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as Session
    if (typeof s.token !== 'string' || typeof s.exp !== 'number' || isExpired(s)) {
      persist(null)
      return null
    }
    current = s
    return s
  } catch {
    return null
  }
}

export function setSession(token: string): Session {
  const exp = decodeExp(token)
  if (exp === null) throw new Error('Token dari server tidak memiliki exp.')
  current = { token, exp }
  persist(current)
  emit()
  return current
}

export function clearSession() {
  if (!current) return
  current = null
  persist(null)
  emit()
}

export function getSession(): Session | null {
  if (current && isExpired(current)) clearSession()
  return current
}

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
