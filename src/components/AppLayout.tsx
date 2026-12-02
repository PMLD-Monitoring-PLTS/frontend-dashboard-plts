import { Suspense, useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Bell, ChartLine, LayoutDashboard, LogOut, Moon, Pause, Play, Settings, Sun } from 'lucide-react'
import { logout } from '../api/endpoints'
import { useLatestCritical, useMe, useTodayAlertCounts } from '../api/queries'
import { clearSession } from '../auth/session'
import { useSession } from '../auth/useSession'
import { formatRelative, formatTime } from '../lib/format'
import { setPrefs, usePrefs } from '../lib/prefs'
import { startOfWibDay } from '../lib/time'
import { useLive } from '../lib/useLive'
import type { DataState } from '../lib/dataState'
import { METRIC_LABEL } from '../lib/alerts'
import { buttonClass, ICON, LevelLabel, Skeleton } from './ui'
import { Logo } from './Logo'
import { formatAlertValue } from './format'

const WARN_BEFORE_MS = 5 * 60_000
const DISMISS_KEY = 'solarpulse.dismissedCritical'

const NAV = [
  { to: '/', label: 'Ringkasan', icon: LayoutDashboard, end: true },
  { to: '/riwayat', label: 'Riwayat', icon: ChartLine, end: false },
  { to: '/alert', label: 'Alert', icon: Bell, end: false },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings, end: false },
]

export function AppLayout() {
  const session = useSession()
  const { paused, theme } = usePrefs()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [expiringSoon, setExpiringSoon] = useState(false)
  const live = useLive()
  const counts = useTodayAlertCounts(startOfWibDay(live.now))
  const warningCount = counts.warning.data?.length ?? 0
  const me = useMe()

  // Tidak ada refresh token: beri tahu 5 menit sebelum exp, lalu keluar tepat di exp.
  useEffect(() => {
    if (!session) return
    const msLeft = session.exp * 1000 - Date.now()
    const warn = setTimeout(() => setExpiringSoon(true), Math.max(0, msLeft - WARN_BEFORE_MS))
    const end = setTimeout(() => {
      clearSession()
      queryClient.clear()
    }, Math.max(0, msLeft))
    return () => {
      clearTimeout(warn)
      clearTimeout(end)
    }
  }, [session, queryClient])

  async function handleLogout() {
    await logout()
    clearSession()
    queryClient.clear()
    navigate('/login', { replace: true })
  }

  const pauseButton = (
    <button
      type="button"
      className={`${buttonClass.ghost} lg:h-9 lg:w-full lg:justify-start lg:gap-2.5 lg:px-3 lg:font-normal`}
      aria-pressed={paused}
      onClick={() => {
        setPrefs({ paused: !paused })
        if (paused) void live.refetch()
      }}
    >
      {paused ? <Play {...ICON} /> : <Pause {...ICON} />}
      <span className="sr-only lg:not-sr-only">{paused ? 'Lanjutkan pembaruan' : 'Jeda pembaruan'}</span>
    </button>
  )
  const themeButton = (
    <button
      type="button"
      className={`${buttonClass.ghost} lg:h-9 lg:w-full lg:justify-start lg:gap-2.5 lg:px-3 lg:font-normal`}
      onClick={() => setPrefs({ theme: theme === 'dark' ? 'light' : 'dark' })}
    >
      {theme === 'dark' ? <Sun {...ICON} /> : <Moon {...ICON} />}
      <span className="sr-only lg:not-sr-only">{theme === 'dark' ? 'Tema terang' : 'Tema gelap'}</span>
    </button>
  )
  const logoutButton = (
    <button type="button" className={`${buttonClass.ghost} lg:h-9 lg:w-full lg:justify-start lg:gap-2.5 lg:px-3 lg:font-normal`} onClick={handleLogout}>
      <LogOut {...ICON} />
      <span className="sr-only lg:not-sr-only">Keluar</span>
    </button>
  )

  return (
    <div className="min-h-dvh pb-20 lg:grid lg:grid-cols-[240px_1fr] lg:pb-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2">
        Lewati ke konten
      </a>

      {/* Sidebar (layar lebar) */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-border lg:bg-surface lg:px-3 lg:py-4">
        <p className="flex h-9 items-center gap-2 px-3 text-md font-semibold">
          <Logo />
          SolarPulse
        </p>
        <nav aria-label="Navigasi utama" className="mt-6">
          <ul className="flex flex-col gap-1">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `flex h-9 items-center gap-2.5 rounded-md px-3 transition-colors duration-150 ${
                      isActive ? 'bg-surface-2 font-medium text-text' : 'text-muted hover:bg-surface-2 hover:text-text'
                    }`
                  }
                >
                  <Icon {...ICON} />
                  <span className="flex-1">{label}</span>
                  {to === '/alert' && warningCount > 0 && (
                    <span className="font-mono text-xs text-muted">
                      {warningCount >= 200 ? '200+' : warningCount}
                      <span className="sr-only"> peringatan hari ini</span>
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-auto flex flex-col gap-1 border-t border-border pt-4">
          <div className="mb-2 px-3">
            <DeviceStatus state={live.state} lastReading={live.lastReading} now={live.now} />
          </div>
          {pauseButton}
          {themeButton}
          {logoutButton}
          {me.data && <p className="mt-2 truncate px-3 text-xs text-muted" title={me.data.email}>{me.data.email}</p>}
        </div>
      </aside>

      <div className="min-w-0">
        {/* Header ringkas (layar kecil) */}
        <header className="border-b border-border bg-surface lg:hidden">
          <div className="flex h-14 items-center gap-3 px-4">
            <p className="flex items-center gap-2 text-md font-semibold">
              <Logo />
              SolarPulse
            </p>
            <div className="ml-auto flex items-center gap-1">
              <DeviceStatus state={live.state} lastReading={live.lastReading} now={live.now} />
              {pauseButton}
              {themeButton}
              {logoutButton}
            </div>
          </div>
        </header>

        {paused && (
          <p className="border-b border-border bg-surface-2 px-4 py-2 text-center text-sm text-muted">
            Pembaruan otomatis dijeda{live.checkedAt ? `, data per ${formatTime(live.checkedAt)} WIB` : ''}
          </p>
        )}
        {expiringSoon && (
          <p className="border-b border-border bg-surface-2 px-4 py-2 text-center text-sm">
            Sesi berakhir dalam 5 menit. Simpan pekerjaan lalu login ulang.
          </p>
        )}
        <GlobalBanners live={live} />
        <Announcer state={live.state} />

        <main id="main" className="mx-auto max-w-[1440px] px-4 py-6 md:px-8 md:py-8">
          <Suspense fallback={<Skeleton className="h-96" />}>
            <Outlet />
          </Suspense>
        </main>
        <footer className="mx-auto max-w-[1440px] px-4 pb-8 text-xs text-muted md:px-8">Semua waktu dalam WIB (UTC+7)</footer>
      </div>

      <nav aria-label="Navigasi utama" className="fixed inset-x-0 bottom-0 border-t border-border bg-surface lg:hidden">
        <ul className="grid grid-cols-4">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex h-16 flex-col items-center justify-center gap-1 text-xs ${isActive ? 'font-medium text-text' : 'text-muted'}`
                }
              >
                <Icon size={18} strokeWidth={1.5} aria-hidden />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}


const STATE_TEXT: Record<DataState, string> = {
  loading: 'Memuat',
  unreachable: 'Server tidak terjangkau',
  'no-data': 'Belum ada data',
  offline: 'Perangkat offline',
  stale: 'Data lama',
  fresh: 'Online',
}

function DeviceStatus({ state, lastReading, now }: { state: DataState; lastReading: Date | null; now: Date }) {
  const live = state === 'fresh'
  return (
    <p className="flex items-center gap-2 text-sm" title={lastReading ? `Pembacaan terakhir ${formatTime(lastReading)} WIB` : undefined}>
      <span className="relative flex size-2.5" aria-hidden>
        <span
          className={`relative size-2.5 rounded-full ${
            live ? 'bg-ok' : state === 'stale' ? 'border border-muted' : 'bg-faint'
          }`}
        />
      </span>
      <span className={live ? 'text-text' : 'text-muted'}>
        {STATE_TEXT[state]}
        {lastReading && state !== 'fresh' && state !== 'loading' && (
          <span className="hidden xl:inline">, {formatRelative(lastReading, now)}</span>
        )}
      </span>
    </p>
  )
}

function GlobalBanners({ live }: { live: ReturnType<typeof useLive> }) {
  const latestCritical = useLatestCritical()
  const [dismissedId, setDismissedId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY)
    } catch {
      return null
    }
  })
  const data = live.latest.data
  const criticalId = latestCritical.data?.id ?? 'status'
  const showCritical = data?.system_status === 'critical' && dismissedId !== criticalId

  return (
    <>
      {live.state === 'unreachable' && (
        <div className="border-b border-border bg-surface-2">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm md:px-8">
            <p>
              Tidak dapat terhubung ke server. Menampilkan data terakhir
              {live.checkedAt ? ` (diperbarui ${formatTime(live.checkedAt)} WIB)` : ''}.
            </p>
            <button type="button" className="underline underline-offset-2" onClick={() => void live.refetch()}>
              Coba lagi
            </button>
          </div>
        </div>
      )}
      {showCritical && (
        <div className="border-b border-l-[3px] border-b-border border-l-crit bg-crit-bg">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm md:px-8">
            <LevelLabel level="critical">Kondisi kritis</LevelLabel>
            <p className="text-text">
              {latestCritical.data
                ? `${METRIC_LABEL[latestCritical.data.metric] ?? latestCritical.data.metric} ${formatAlertValue(latestCritical.data.metric, latestCritical.data.value)}, batas ${formatAlertValue(latestCritical.data.metric, latestCritical.data.threshold)}, pukul ${formatTime(new Date(latestCritical.data.timestamp))} WIB`
                : 'Baterai melewati batas kritis'}
            </p>
            <NavLink to="/alert" className="underline underline-offset-2">
              Buka log alert
            </NavLink>
            <button
              type="button"
              className="ml-auto text-muted underline underline-offset-2"
              onClick={() => {
                setDismissedId(criticalId)
                try {
                  sessionStorage.setItem(DISMISS_KEY, criticalId)
                } catch {
                  // diabaikan
                }
              }}
            >
              Tutup untuk sesi ini
            </button>
          </div>
        </div>
      )}
      <CriticalAnnouncer id={latestCritical.data?.id ?? null} text={latestCritical.data?.message ?? null} />
    </>
  )
}

/** Umumkan hanya transisi status, bukan setiap polling. Region sudah ada sejak awal (kosong). */
function Announcer({ state }: { state: DataState }) {
  const prev = useRef<DataState>(state)
  const [message, setMessage] = useState('')
  useEffect(() => {
    const was = prev.current
    prev.current = state
    if (was === 'loading' || was === state) return
    if (state === 'offline') setMessage('Perangkat offline')
    else if (state === 'unreachable') setMessage('Koneksi ke server terputus')
    else if (state === 'fresh' && (was === 'offline' || was === 'unreachable' || was === 'stale')) setMessage('Data kembali terbaru')
  }, [state])
  return (
    <div role="status" className="sr-only">
      {message}
    </div>
  )
}

function CriticalAnnouncer({ id, text }: { id: string | null; text: string | null }) {
  const first = useRef<string | null | undefined>(undefined)
  const [message, setMessage] = useState('')
  useEffect(() => {
    // Alert yang sudah ada saat halaman dibuka tidak diumumkan; hanya id baru.
    if (first.current === undefined) {
      first.current = id
      return
    }
    if (id && id !== first.current) {
      first.current = id
      setMessage(`Alert kritis baru: ${text ?? ''}`)
    }
  }, [id, text])
  return (
    <div role="alert" className="sr-only">
      {message}
    </div>
  )
}
