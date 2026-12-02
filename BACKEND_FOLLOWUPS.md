# Tindak lanjut backend

Status per 1 Des 2026, setelah branch lokal `feature/backend-gaps` (belum di-push) di `backend-monitoring-plts`, `Telegram-Bot-PLTS`, dan `API-Contract-PLTS-PMLD`.

## Sudah diperbaiki
- **History memotong data terbaru:** backend sekarang mengirim titik terbaru dan flag `truncated`.
- **Logout:** token dicabut lewat tabel `revoked_tokens` (jti). Ganti password juga mencabut token.
- **Alert:**
  - Alert jadi episode (`state`, `resolved_at`, `last_seen_at`) dengan histeresis 0,1 V / 100 mA, jadi tidak ada lagi satu baris per pembacaan.
  - Ambang baru: tegangan tinggi dan arus beban.
  - Alert `device.offline` dari watchdog tiap menit.
  - Endpoint acknowledge dan paginasi `cursor`.
- **Telegram:**
  - Subscriber dan catatan pengiriman disimpan di backend (`/api/v1/internal/*`, `X-Service-Key`), jadi `delivered_to_telegram` sekarang berarti.
  - Bot memakai endpoint ini, ditambah perintah `/stop`.
- **User:** role `admin`/`viewer`, endpoint `/users` (admin), `/auth/me`, `/auth/change-password`.
- **Ambang batas:** audit perubahan (`/alerts/config/audit`), dan `version` + 409 untuk update bersamaan.
- **Data dan waktu:** rekap harian di server (`/telemetry/daily`) dan `server_now` di `/system/status`.
- **Deploy:**
  - Secret wajib diisi di `.env` (tanpa fallback default).
  - Port 3000/5433 hanya di `127.0.0.1`.
  - CORS default kosong.
  - Versi paket Python di-pin.
- **Kontrak API:** disamakan dengan backend (`{detail}`, 422, 403, nullable, endpoint baru, endpoint webhook diganti endpoint internal).

## Sengaja belum dikerjakan
- **Refresh token:** sesi 8 jam dengan pencabutan token dianggap cukup untuk tim kecil. Refresh token menambah rotasi dan penyimpanan token yang belum dibutuhkan.
- **Cookie httpOnly:** butuh perubahan alur auth di frontend dan backend, plus perlindungan CSRF. Token di sessionStorage + CSP ketat dipakai dulu.
- **Ambang untuk daya panel:** tanpa sensor iradiasi, "panel rendah" tidak bisa dibedakan dari cuaca mendung.
- **Webhook Telegram di backend** (sesuai kontrak lama): bot sudah berjalan sebagai service terpisah dengan polling, jadi webhook akan menduplikasi bot.
- **UI kelola user di dashboard:** API sudah ada, UI belum.
- **Migrasi skema:** masih memakai `ALTER TABLE ... IF NOT EXISTS` di `core/migrations.py`. Pindah ke Alembic saat butuh rename/drop kolom.
