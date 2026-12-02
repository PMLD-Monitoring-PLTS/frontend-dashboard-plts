import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../api/client'
import {
  changePassword,
  createUser,
  getDemo,
  listUsers,
  putDemoWeather,
  putThresholds,
  rejectUser,
  startDemoFault,
  stopDemoFault,
  updateUser,
  type DemoState,
} from '../api/endpoints'
import { useMe, useThresholds } from '../api/queries'
import { clearSession } from '../auth/session'
import type { ThresholdsConfig } from '../api/types'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { buttonClass, Card, Select, Skeleton } from '../components/ui'
import { setPrefs, usePrefs, type BatteryChemistry } from '../lib/prefs'
import { FIELDS, fromConfig, thresholdSchema, THRESHOLD_DEFAULTS, toConfig, type ThresholdValues } from '../lib/thresholdForm'

export function SettingsPage() {
  return (
    <>
      <h1 className="mb-6 text-xl font-semibold tracking-[-0.01em]">Pengaturan</h1>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
        <ThresholdCard />
        <div className="flex flex-col gap-4 lg:col-span-5 lg:gap-6">
          <DemoCard />
          <DisplayCard />
          <PasswordCard />
        </div>
        <UsersCard />
      </div>
    </>
  )
}

function ThresholdCard() {
  const thresholds = useThresholds()
  if (thresholds.isPending) return <Skeleton className="h-96 lg:col-span-7" />
  if (thresholds.isError)
    return (
      <Card title="Batas peringatan baterai" className="lg:col-span-7 lg:self-start">
        <p className="flex flex-wrap items-center gap-3 text-muted">
          {thresholds.error.message}
          <button type="button" className="text-text underline underline-offset-2" onClick={() => void thresholds.refetch()}>
            Coba lagi
          </button>
        </p>
      </Card>
    )
  return <ThresholdForm current={thresholds.data} />
}

function useIsAdmin() {
  return useMe().data?.role === 'admin'
}

function ThresholdForm({ current }: { current: ThresholdsConfig }) {
  const queryClient = useQueryClient()
  const isAdmin = useIsAdmin()
  const saved = fromConfig(current)
  const [pending, setPending] = useState<ThresholdValues | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [savedMessage, setSavedMessage] = useState('')
  const summaryRef = useRef<HTMLDivElement>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, dirtyFields, submitCount },
  } = useForm<ThresholdValues>({ resolver: zodResolver(thresholdSchema), defaultValues: saved })

  const mutation = useMutation({
    mutationFn: (v: ThresholdValues) => putThresholds(toConfig(v, current.version)),
    // Pesimistis: tampilan baru berubah setelah server menyimpan, lalu status dihitung ulang.
    onSuccess: async (data) => {
      queryClient.setQueryData(['thresholds'], data)
      await queryClient.invalidateQueries({ queryKey: ['latest'] })
      reset(fromConfig(data))
      setPending(null)
      setServerError(null)
      setSavedMessage('Batas tersimpan')
    },
    onError: (e) => {
      setPending(null)
      setServerError(e instanceof ApiError ? e.message : 'Batas gagal disimpan')
      // 409: orang lain sudah mengubah; ambil versi terbaru supaya simpan berikutnya memakai version baru.
      if (e instanceof ApiError && e.status === 409) void queryClient.invalidateQueries({ queryKey: ['thresholds'] })
    },
  })

  const fieldErrors = FIELDS.flatMap((f) => (errors[f.name]?.message ? [{ name: f.name, message: errors[f.name]!.message! }] : []))
  const hasErrors = fieldErrors.length > 0 || serverError !== null

  useEffect(() => {
    if (hasErrors) summaryRef.current?.focus()
  }, [hasErrors, submitCount])

  // Cegah perubahan hilang saat tab ditutup atau dimuat ulang.
  useEffect(() => {
    if (!isDirty) return
    const handler = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [isDirty])

  return (
    <Card title="Batas peringatan baterai" className="lg:col-span-7 lg:self-start">
      <p className="mb-5 max-w-prose text-muted">
        Backend memakai batas ini untuk menentukan status sistem dan mencatat alert. Arus discharge bernilai negatif:
        semakin negatif, semakin besar arus yang keluar dari baterai.
        {!isAdmin && ' Hanya admin yang bisa mengubah batas.'}
      </p>

      {hasErrors && (
        <div ref={summaryRef} tabIndex={-1} role="alert" aria-labelledby="threshold-errors" className="mb-5 rounded-md border-l-[3px] border-crit bg-crit-bg px-4 py-3">
          <h3 id="threshold-errors" className="font-medium text-crit">
            Batas belum bisa disimpan
          </h3>
          <ul className="mt-1 text-sm">
            {serverError && <li>{serverError}</li>}
            {fieldErrors.map((f) => (
              <li key={f.name}>
                <a href={`#${f.name}`} className="underline underline-offset-2">
                  {f.message}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form
        noValidate
        onSubmit={handleSubmit((v) => {
          setSavedMessage('')
          setServerError(null)
          setPending(v)
        })}
      >
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {FIELDS.map((f) => {
            const err = errors[f.name]?.message
            const changed = dirtyFields[f.name]
            return (
              <div key={f.name} className="flex flex-col gap-1.5">
                <label htmlFor={f.name} className="font-medium">
                  {f.label} ({f.unit})
                </label>
                <p id={`${f.name}-hint`} className="text-sm text-muted">
                  Tersimpan: {saved[f.name]} {f.unit}
                  {changed && ', diubah'}
                </p>
                {err && (
                  <p id={`${f.name}-error`} className="text-sm text-crit">
                    {err}
                  </p>
                )}
                <input
                  id={f.name}
                  inputMode="decimal"
                  autoComplete="off"
                  className={`h-11 rounded-md border bg-surface px-3 text-md ${err ? 'border-crit' : changed ? 'border-text' : 'border-border-strong'}`}
                  aria-invalid={!!err}
                  readOnly={!isAdmin}
                  aria-describedby={`${f.name}-hint${err ? ` ${f.name}-error` : ''}`}
                  {...register(f.name)}
                />
              </div>
            )
          })}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button type="submit" className={buttonClass.primary} disabled={!isAdmin || !isDirty || mutation.isPending}>
            Simpan batas
          </button>
          <button
            type="button"
            className={buttonClass.secondary}
            disabled={!isAdmin}
            onClick={() => setPending(thresholdSchema.parse(THRESHOLD_DEFAULTS))}
          >
            Kembalikan ke default
          </button>
          <p role="status" className="text-sm text-ok">
            {savedMessage}
          </p>
        </div>
      </form>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title="Simpan batas baru?"
        confirmLabel="Simpan batas"
        busy={mutation.isPending}
        onConfirm={() => pending && mutation.mutate(pending)}
      >
        <table className="w-full text-sm">
          <caption className="sr-only">Perubahan batas</caption>
          <thead className="text-left text-muted">
            <tr>
              <th scope="col" className="pb-2 font-medium">Batas</th>
              <th scope="col" className="pb-2 text-right font-medium">Lama</th>
              <th scope="col" className="pb-2 text-right font-medium">Baru</th>
            </tr>
          </thead>
          <tbody>
            {pending &&
              FIELDS.map((f) => (
                <tr key={f.name} className={`border-t border-border ${pending[f.name] !== saved[f.name] ? 'font-medium' : 'text-muted'}`}>
                  <td className="py-1.5">{f.label}</td>
                  <td className="py-1.5 text-right">
                    {saved[f.name]} {f.unit}
                  </td>
                  <td className="py-1.5 text-right">
                    {pending[f.name]} {f.unit}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </ConfirmDialog>
    </Card>
  )
}

const WEATHER_OPTIONS: { value: DemoState['weather']; label: string }[] = [
  { value: null, label: 'Asli' },
  { value: 'clear', label: 'Cerah' },
  { value: 'cloudy', label: 'Mendung' },
  { value: 'rain', label: 'Hujan' },
]
const FAULT_LABEL: Record<NonNullable<DemoState['fault']>, string> = {
  battery_low: 'Tegangan aki rendah',
  overload: 'Beban berlebih',
}

/** Kontrol pameran: paksa cuaca dan picu gangguan. Data tetap lewat simulator, jadi alert dan Telegram ikut berjalan. */
function DemoCard() {
  const isAdmin = useIsAdmin()
  const qc = useQueryClient()
  const demo = useQuery({ queryKey: ['demo'], queryFn: ({ signal }) => getDemo(signal), enabled: isAdmin, refetchInterval: 10_000 })
  const [minutes, setMinutes] = useState(3)
  const [error, setError] = useState<string | null>(null)
  const mutation = useMutation({
    mutationFn: (fn: () => Promise<DemoState>) => fn(),
    onSuccess: (data) => {
      qc.setQueryData(['demo'], data)
      setError(null)
      // Simulator mengirim data baru dalam ±5 detik; muat ulang tampilan setelah itu
      setTimeout(() => void qc.invalidateQueries({ queryKey: ['weather'] }), 500)
      setTimeout(() => void qc.invalidateQueries(), 8_000)
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Mode demo gagal diubah'),
  })

  if (!isAdmin) return null
  const state = demo.data
  const until = state?.fault_until ? new Date(state.fault_until).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : null

  return (
    <Card title="Mode demo">
      <p className="mb-5 text-muted">
        Untuk pameran. Simulator mengikuti pengaturan ini dalam ±5 detik, lalu alert dikirim ke Telegram seperti kejadian asli.
      </p>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <span id="demo-weather" className="font-medium">
            Cuaca
          </span>
          <div role="group" aria-labelledby="demo-weather" className="flex flex-wrap gap-2">
            {WEATHER_OPTIONS.map((o) => {
              const active = (state?.weather ?? null) === o.value
              return (
                <button
                  key={o.label}
                  type="button"
                  aria-pressed={active}
                  disabled={!state || mutation.isPending}
                  className={`${active ? buttonClass.primary : buttonClass.secondary} h-9`}
                  onClick={() => mutation.mutate(() => putDemoWeather(o.value))}
                >
                  {o.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="font-medium">Picu gangguan</span>
          {state?.fault ? (
            <div className="flex flex-wrap items-center gap-3 rounded-md border-l-[3px] border-crit bg-crit-bg px-3 py-2">
              <span className="flex-1 text-sm">
                {FAULT_LABEL[state.fault]} aktif sampai {until} WIB
              </span>
              <button type="button" className={`${buttonClass.secondary} h-9`} disabled={mutation.isPending} onClick={() => mutation.mutate(stopDemoFault)}>
                Hentikan
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {(Object.keys(FAULT_LABEL) as NonNullable<DemoState['fault']>[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`${buttonClass.secondary} h-9`}
                  disabled={!state || mutation.isPending}
                  onClick={() => mutation.mutate(() => startDemoFault(f, minutes))}
                >
                  {FAULT_LABEL[f]}
                </button>
              ))}
              <Select size="sm" className="w-28" aria-label="Lama gangguan" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
                <option value={1}>1 menit</option>
                <option value={3}>3 menit</option>
                <option value={5}>5 menit</option>
              </Select>
            </div>
          )}
          <span className="text-sm text-muted">Setelah waktunya habis, pembacaan kembali normal dan alert ditutup otomatis.</span>
        </div>
        {error && (
          <p role="alert" className="text-sm text-crit">
            {error}
          </p>
        )}
      </div>
    </Card>
  )
}

function DisplayCard() {
  const { chemistry, pollMs, theme } = usePrefs()
  return (
    <Card title="Tampilan">
      <p className="mb-5 text-muted">Pengaturan ini hanya berlaku di browser ini.</p>
      <div className="flex flex-col gap-5">
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Jenis baterai</span>
          <span className="text-sm text-muted">Dipakai untuk perkiraan kapasitas dari tegangan</span>
          <Select className="w-full" value={chemistry} onChange={(e) => setPrefs({ chemistry: e.target.value as BatteryChemistry })}>
            <option value="unknown">Belum diketahui</option>
            <option value="lead-acid">Lead-acid (aki 12 V)</option>
            <option value="lifepo4">LiFePO4 12 V</option>
          </Select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Pembaruan otomatis</span>
          <Select className="w-full" value={pollMs} onChange={(e) => setPrefs({ pollMs: Number(e.target.value) === 60_000 ? 60_000 : 30_000 })}>
            <option value={30_000}>Tiap 30 detik</option>
            <option value={60_000}>Tiap 60 detik</option>
          </Select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Tema</span>
          <Select className="w-full" value={theme} onChange={(e) => setPrefs({ theme: e.target.value === 'dark' ? 'dark' : 'light' })}>
            <option value="light">Terang</option>
            <option value="dark">Gelap</option>
          </Select>
        </label>
      </div>
    </Card>
  )
}

function PasswordCard() {
  const me = useMe()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const input = 'h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-md'

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (next.length < 8) return setError('Password baru minimal 8 karakter')
    setBusy(true)
    setError(null)
    try {
      await changePassword(current, next)
      // Token lama dicabut server; pengguna diarahkan ke login.
      clearSession()
      window.location.assign('/login')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Password gagal diganti')
      setBusy(false)
    }
  }

  return (
    <Card title="Akun">
      <p className="mb-5 text-muted">
        {me.data ? `${me.data.email}, ${me.data.role === 'admin' ? 'admin' : 'hanya baca'}` : 'Memuat…'}
      </p>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Password saat ini</span>
          <input type="password" autoComplete="current-password" className={input} value={current} onChange={(e) => setCurrent(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Password baru</span>
          <span className="text-sm text-muted">Minimal 8 karakter. Setelah diganti, kamu perlu login ulang.</span>
          <input type="password" autoComplete="new-password" className={input} value={next} onChange={(e) => setNext(e.target.value)} />
        </label>
        {error && (
          <p role="alert" className="text-sm text-crit">
            {error}
          </p>
        )}
        <div>
          <button type="submit" className={buttonClass.secondary} disabled={busy || !current || !next}>
            {busy ? 'Menyimpan…' : 'Ganti password'}
          </button>
        </div>
      </form>
    </Card>
  )
}

type Role = 'admin' | 'viewer'
const ROLE_LABEL: Record<Role, string> = { admin: 'Admin', viewer: 'Hanya baca' }

/** Daftar pengguna untuk admin. Email yang terdaftar di sini juga bisa masuk dengan Google. */
function UsersCard() {
  const isAdmin = useIsAdmin()
  const qc = useQueryClient()
  const users = useQuery({ queryKey: ['users'], queryFn: ({ signal }) => listUsers(signal), enabled: isAdmin })
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('viewer')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const input = 'h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-md'

  const refresh = () => qc.invalidateQueries({ queryKey: ['users'] })
  const fail = (err: unknown) => setError(err instanceof ApiError ? err.message : 'Perubahan gagal disimpan')
  const add = useMutation({
    mutationFn: () => createUser({ email: email.trim(), role, password: password || undefined }),
    onSuccess: (u) => {
      setNotice(`${u.email} ditambahkan`)
      setEmail('')
      setPassword('')
      setError(null)
      void refresh()
    },
    onError: fail,
  })
  const reject = useMutation({
    mutationFn: (id: number) => rejectUser(id),
    onSuccess: () => {
      setError(null)
      void refresh()
    },
    onError: fail,
  })
  const update = useMutation({
    mutationFn: (v: { id: number; role?: Role; is_active?: boolean }) => updateUser(v.id, v),
    onSuccess: () => {
      setError(null)
      void refresh()
    },
    onError: fail,
  })

  if (!isAdmin) return null
  const requests = users.data?.filter((u) => u.pending) ?? []
  const members = users.data?.filter((u) => !u.pending) ?? []

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setNotice(null)
    if (password && password.length < 8) return setError('Password minimal 8 karakter, atau kosongkan')
    add.mutate()
  }

  return (
    <Card title="Pengguna" className="lg:col-span-12">
      <p className="mb-5 max-w-prose text-muted">
        Hanya email di daftar ini yang bisa masuk. Orang yang masuk dengan Google tanpa terdaftar muncul sebagai permintaan akses di bawah.
      </p>
      {requests.length > 0 && (
        <section aria-labelledby="requests-title" className="mb-6 rounded-md border border-border bg-surface-2 p-4">
          <h3 id="requests-title" className="mb-3 font-medium">
            Menunggu persetujuan ({requests.length})
          </h3>
          <ul className="flex flex-col gap-3">
            {requests.map((u) => (
              <RequestRow
                key={u.id}
                email={u.email}
                busy={update.isPending || reject.isPending}
                onApprove={(r) => update.mutate({ id: u.id, role: r, is_active: true })}
                onReject={() => reject.mutate(u.id)}
              />
            ))}
          </ul>
        </section>
      )}
      {users.isPending ? (
        <Skeleton className="h-32" />
      ) : users.isError ? (
        <p className="text-muted">{users.error.message}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] table-fixed text-left">
            <colgroup>
              <col />
              <col className="w-44" />
              <col className="w-28" />
              <col className="w-36" />
            </colgroup>
            <thead className="text-sm text-muted">
              <tr className="border-b border-border">
                <th className="py-2 pr-4 font-normal">Email</th>
                <th className="py-2 pr-4 font-normal">Peran</th>
                <th className="py-2 pr-4 font-normal">Status</th>
                <th className="py-2 text-right font-normal">
                  <span className="sr-only">Aksi</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {members.map((u) => (
                <tr key={u.id} className="border-b border-border">
                  <td className="truncate py-3 pr-4">{u.email}</td>
                  <td className="py-3 pr-4">
                    <Select
                      size="sm"
                      className="w-36"
                      aria-label={`Peran ${u.email}`}
                      value={u.role}
                      disabled={update.isPending}
                      onChange={(e) => update.mutate({ id: u.id, role: e.target.value as Role })}
                    >
                      <option value="viewer">{ROLE_LABEL.viewer}</option>
                      <option value="admin">{ROLE_LABEL.admin}</option>
                    </Select>
                  </td>
                  <td className={`py-3 pr-4 ${u.is_active ? '' : 'text-muted'}`}>{u.is_active ? 'Aktif' : 'Nonaktif'}</td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      className={buttonClass.ghost}
                      disabled={update.isPending}
                      onClick={() => update.mutate({ id: u.id, is_active: !u.is_active })}
                    >
                      {u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3 className="mt-8 mb-3 font-medium">Tambah pengguna</h3>
      <form onSubmit={submit} noValidate className="grid grid-cols-1 items-end gap-4 md:grid-cols-[2fr_11rem_1.5fr_auto]">
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Email</span>
          <input type="email" autoComplete="off" className={input} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Peran</span>
          <Select className="w-full" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            <option value="viewer">{ROLE_LABEL.viewer}</option>
            <option value="admin">{ROLE_LABEL.admin}</option>
          </Select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">
            Password <span className="font-normal text-muted">(opsional)</span>
          </span>
          <input type="password" autoComplete="new-password" className={input} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button type="submit" className={`${buttonClass.primary} h-11`} disabled={!email.trim() || add.isPending}>
          {add.isPending ? 'Menyimpan…' : 'Tambah'}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm text-crit">
          {error}
        </p>
      )}
      {notice && !error && (
        <p role="status" className="mt-3 text-sm text-ok">
          {notice}
        </p>
      )}
    </Card>
  )
}

function RequestRow({ email, busy, onApprove, onReject }: { email: string; busy: boolean; onApprove: (role: Role) => void; onReject: () => void }) {
  const [role, setRole] = useState<Role>('viewer')
  return (
    <li className="flex flex-wrap items-center gap-3">
      <span className="min-w-48 flex-1">{email}</span>
      <Select size="sm" className="w-36" aria-label={`Peran untuk ${email}`} value={role} onChange={(e) => setRole(e.target.value as Role)}>
        <option value="viewer">{ROLE_LABEL.viewer}</option>
        <option value="admin">{ROLE_LABEL.admin}</option>
      </Select>
      <button type="button" className={`${buttonClass.primary} h-9`} disabled={busy} onClick={() => onApprove(role)}>
        Setujui
      </button>
      <button type="button" className={`${buttonClass.ghost} h-9`} disabled={busy} onClick={onReject}>
        Tolak
      </button>
    </li>
  )
}
