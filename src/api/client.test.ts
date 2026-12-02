import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { ApiError, buildUrl, setUnauthorizedHandler } from './client'
import { getAlertLog, getLatest, login, logout } from './endpoints'
import { clearSession, getSession, loadSession, setSession } from '../auth/session'

// jsdom tidak punya origin http, jadi URL relatif diarahkan ke host uji
const ORIGIN = 'http://localhost'
const server = setupServer()
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' })
  const realFetch = globalThis.fetch
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    realFetch(typeof input === 'string' && input.startsWith('/') ? ORIGIN + input : input, init),
  )
})
afterEach(() => {
  server.resetHandlers()
  clearSession()
})
afterAll(() => server.close())

/** JWT palsu dengan exp tertentu (detik); signature tidak dicek di klien. */
const fakeJwt = (exp: number) => `x.${btoa(JSON.stringify({ sub: '1', exp }))}.y`
const future = () => Math.floor(Date.now() / 1000) + 3600

describe('buildUrl', () => {
  it('meng-encode + pada offset waktu', () => {
    expect(buildUrl('/alerts/log', { to: '2026-12-01T10:00:00+07:00' })).toBe(
      '/api/v1/alerts/log?to=2026-12-01T10%3A00%3A00%2B07%3A00',
    )
  })
})

describe('error format {detail}', () => {
  it('detail string menjadi pesan', async () => {
    server.use(http.post(`${ORIGIN}/api/v1/auth/login`, () => HttpResponse.json({ detail: 'Email atau password salah.' }, { status: 401 })))
    await expect(login('a@b.co', 'x')).rejects.toMatchObject({ status: 401, message: 'Email atau password salah.' })
  })
  it('detail array 422 dipetakan ke field', async () => {
    server.use(
      http.post(`${ORIGIN}/api/v1/auth/login`, () =>
        HttpResponse.json({ detail: [{ type: 'value_error', loc: ['body', 'email'], msg: 'bukan email valid' }] }, { status: 422 }),
      ),
    )
    const err = (await login('x', 'x').catch((e: unknown) => e)) as ApiError
    expect(err.fieldErrors).toEqual({ email: 'bukan email valid' })
  })
  it('fetch gagal = server tidak terjangkau', async () => {
    server.use(http.get(`${ORIGIN}/api/v1/telemetry/latest`, () => HttpResponse.error()))
    setSession(fakeJwt(future()))
    const err = (await getLatest().catch((e: unknown) => e)) as ApiError
    expect(err.status).toBe(0)
    expect(err.unreachable).toBe(true)
  })
})

describe('auth', () => {
  it('menyimpan sesi di sessionStorage, bukan localStorage', () => {
    setSession(fakeJwt(future()))
    expect(sessionStorage.getItem('solarpulse.session')).toContain('exp')
    expect(localStorage.length).toBe(0)
  })
  it('sesi kedaluwarsa dibuang saat boot', () => {
    sessionStorage.setItem('solarpulse.session', JSON.stringify({ token: 't', exp: 1 }))
    expect(loadSession()).toBeNull()
  })
  it('401 menghapus sesi dan memanggil handler', async () => {
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    setSession(fakeJwt(future()))
    server.use(http.get(`${ORIGIN}/api/v1/telemetry/latest`, () => HttpResponse.json({ detail: 'Token tidak valid atau sudah expired.' }, { status: 401 })))
    await expect(getLatest()).rejects.toBeInstanceOf(ApiError)
    expect(getSession()).toBeNull()
    expect(handler).toHaveBeenCalledOnce()
  })
  it('logout tetap berhasil walau server gagal', async () => {
    setSession(fakeJwt(future()))
    server.use(http.post(`${ORIGIN}/api/v1/auth/logout`, () => HttpResponse.error()))
    await expect(logout()).resolves.toBeUndefined()
  })
})

describe('endpoint', () => {
  it('/latest 404 berarti belum ada data, bukan error', async () => {
    setSession(fakeJwt(future()))
    server.use(http.get(`${ORIGIN}/api/v1/telemetry/latest`, () => HttpResponse.json({ detail: 'Belum ada data telemetri yang tersedia.' }, { status: 404 })))
    await expect(getLatest()).resolves.toBeNull()
  })
  it('log alert mengirim to dengan offset WIB', async () => {
    setSession(fakeJwt(future()))
    let seen = ''
    server.use(
      http.get(`${ORIGIN}/api/v1/alerts/log`, ({ request }) => {
        seen = new URL(request.url).searchParams.get('to') ?? ''
        return HttpResponse.json({ status: 'success', data: { alerts: [] } })
      }),
    )
    await getAlertLog({ to: new Date('2026-12-01T03:00:00Z'), limit: 50 })
    expect(seen).toBe('2026-12-01T10:00:00+07:00')
  })
})
