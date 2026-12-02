import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ApiError } from '../api/client'
import { authProviders, login } from '../api/endpoints'
import { setSession } from '../auth/session'
import { useSession } from '../auth/useSession'
import { buttonClass } from '../components/ui'
import { Logo } from '../components/Logo'

const schema = z.object({
  email: z.email('Masukkan alamat email yang valid, misalnya admin@plts.com.'),
  password: z.string().min(1, 'Masukkan password.'),
})
type Values = z.infer<typeof schema>

/** Hanya izinkan redirect internal supaya ?redirect= tidak bisa dipakai ke situs lain. */
function safeRedirect(value: string | null) {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : '/'
}

// Ditandai saat tombol Google ditekan; token di fragment hanya diterima bila login Google dimulai dari tab ini
// (mencegah tautan /login#token=... dari orang lain memasukkan korban ke akun si pengirim)
const GOOGLE_PENDING = 'solarpulse.google-pending'


const GOOGLE_ERROR: Record<string, string> = {
  pending: 'Permintaan akses terkirim. Kamu bisa masuk setelah admin menyetujuinya.',
  not_registered: 'Akun Google ini belum terdaftar. Minta admin menambahkan email kamu di halaman Pengguna.',
  inactive: 'Akun tidak aktif.',
  cancelled: 'Login Google dibatalkan.',
  state: 'Sesi login Google kedaluwarsa. Coba lagi.',
}

/** Backend mengembalikan token login Google di fragment (#token=...), yang tidak pernah terkirim ke server. */
function takeTokenFromHash(): string | null {
  const token = new URLSearchParams(window.location.hash.slice(1)).get('token')
  if (token) window.history.replaceState(null, '', window.location.pathname)
  let started = false
  try {
    started = sessionStorage.getItem(GOOGLE_PENDING) === '1'
    sessionStorage.removeItem(GOOGLE_PENDING)
  } catch {
    // storage diblokir: tolak token fragment
  }
  return token && started ? token : null
}

export function LoginPage() {
  const session = useSession()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const googleError = params.get('google_error')
  const [serverError, setServerError] = useState<string | null>(
    googleError ? (GOOGLE_ERROR[googleError] ?? 'Login Google gagal. Coba lagi atau masuk dengan password.') : null,
  )
  const [google, setGoogle] = useState(false)
  const summaryRef = useRef<HTMLDivElement>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, submitCount },
  } = useForm<Values>({ resolver: zodResolver(schema) })

  const fieldErrors = Object.entries(errors).map(([name, e]) => ({ name, message: e?.message ?? '' }))
  const hasErrors = fieldErrors.length > 0 || serverError !== null

  useEffect(() => {
    if (hasErrors) summaryRef.current?.focus()
  }, [hasErrors, submitCount])

  useEffect(() => {
    const token = takeTokenFromHash()
    if (token) {
      try {
        setSession(token)
      } catch {
        setServerError('Login Google gagal. Coba lagi atau masuk dengan password.')
      }
    }
    void authProviders().then((p) => setGoogle(p.google))
  }, [])

  if (session) return <Navigate to={safeRedirect(params.get('redirect'))} replace />

  async function onSubmit(values: Values) {
    setServerError(null)
    try {
      const res = await login(values.email, values.password)
      setSession(res.access_token)
      navigate(safeRedirect(params.get('redirect')), { replace: true })
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors) {
        for (const [name, message] of Object.entries(e.fieldErrors)) {
          if (name === 'email' || name === 'password') setError(name, { message })
        }
      }
      setServerError(e instanceof ApiError ? e.message : 'Login gagal. Coba lagi.')
    }
  }

  const inputClass =
    'h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-md text-text aria-[invalid=true]:border-crit'

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <p className="mb-8 flex items-center gap-2 text-md font-semibold">
          <Logo />
          SolarPulse
        </p>
        <h1 className="text-xl font-semibold tracking-[-0.01em]">Masuk untuk memantau PLTS</h1>
        <p className="mt-2 text-muted">{google ? 'Masuk dengan akun Google atau email yang sudah terdaftar.' : 'Gunakan akun yang dibuat admin.'}</p>

        {hasErrors && (
          <div
            ref={summaryRef}
            tabIndex={-1}
            role="alert"
            aria-labelledby="login-error-title"
            className="mt-6 rounded-md border-l-[3px] border-crit bg-crit-bg px-4 py-3"
          >
            <h2 id="login-error-title" className="font-medium text-crit">
              Login belum berhasil
            </h2>
            <ul className="mt-1 text-sm">
              {serverError && !fieldErrors.length && <li>{serverError}</li>}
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

        {google && (
          <>
            {/* Navigasi penuh, bukan fetch: alur OAuth berpindah ke halaman Google lalu kembali ke sini */}
            <a
              href="/api/v1/auth/google"
              onClick={() => {
                try {
                  sessionStorage.setItem(GOOGLE_PENDING, '1')
                } catch {
                  // tanpa storage, login Google tidak bisa diselesaikan; login password tetap bisa
                }
              }}
              className={`${buttonClass.secondary} mt-6 h-11 w-full gap-3`}>
              <GoogleMark />
              Masuk dengan Google
            </a>
            <div className="mt-6 flex items-center gap-3 text-sm text-muted" aria-hidden>
              <span className="h-px flex-1 bg-border" />
              atau dengan password
              <span className="h-px flex-1 bg-border" />
            </div>
          </>
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="font-medium">
              Email
            </label>
            {errors.email && (
              <p id="email-error" className="text-sm text-crit">
                {errors.email.message}
              </p>
            )}
            <input
              id="email"
              type="email"
              autoComplete="username"
              className={inputClass}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'email-error' : undefined}
              {...register('email')}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="password" className="font-medium">
              Password
            </label>
            {errors.password && (
              <p id="password-error" className="text-sm text-crit">
                {errors.password.message}
              </p>
            )}
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              className={inputClass}
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? 'password-error' : undefined}
              {...register('password')}
            />
          </div>
          <button type="submit" disabled={isSubmitting} className={`${buttonClass.primary} h-11 w-full`}>
            {isSubmitting ? 'Memproses…' : 'Masuk'}
          </button>
        </form>
      </div>
    </main>
  )
}

/** Logo "G" resmi; warna mengikuti pedoman merek Google untuk tombol Sign in with Google. */
function GoogleMark() {
  return (
    <svg width={18} height={18} viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}
