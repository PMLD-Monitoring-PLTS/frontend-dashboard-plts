# SolarPulse Dashboard

Frontend web untuk monitoring PLTS (panel, beban, baterai). SPA React + Vite yang memakai backend FastAPI di `../backend-monitoring-plts`.

## Menjalankan

**Lewat Docker (bersama seluruh stack):**
```bash
cd ~/dev/pmld-plts
docker compose up -d --build
```
Buka http://localhost:8080, lalu login dengan `SUPERADMIN_EMAIL` / `SUPERADMIN_PASSWORD` dari `.env`.

**Development:** backend harus jalan di `localhost:3000`.
```bash
npm install
npm run dev        # Vite mem-proxy /api ke localhost:3000
```

## Script
| Script | Fungsi |
|---|---|
| `npm run typecheck` | Cek tipe (TypeScript 6) |
| `npm test` | Unit/integrasi (Vitest + MSW) |
| `npm run build` | Build produksi ke `dist/` |
| `npm run gen:api` | Generate ulang `src/api/schema.d.ts` dari `/openapi.json` backend yang sedang jalan |
| `npm run test:e2e` | Smoke test dan pemeriksaan aksesibilitas axe (WCAG 2.2 AA, tema terang dan gelap) ke stack compose. Butuh `E2E_EMAIL` dan `E2E_PASSWORD` di env |

## Catatan teknis
- **API:** base URL selalu `/api/v1` (relatif). Di produksi, nginx mem-proxy `/api/` ke `backend:3000`, jadi tidak ada CORS dan tidak ada URL di bundle.
- **TypeScript 6, bukan 7:** `openapi-typescript` dan `typescript-eslint` belum mendukung TS 7. Generator tipe dijalankan terpisah dengan TS 5 lewat `npx`.
- **Token:** disimpan di memori + `sessionStorage` (bukan `localStorage`). Tidak ada refresh token, jadi sesi berakhir di `exp` (8 jam).
- **Endpoint history:** backend memotong titik **terbaru** kalau melebihi `limit`. Frontend memilih interval dari panjang rentang dan selalu mengirim `limit=1000` (lihat `src/lib/history.ts`).
- **Styling:** Tailwind CSS 4 dengan token di `src/index.css`, IBM Plex Sans/Mono self-host, ECharts membaca token yang sama. Tema terang default, gelap lewat Pengaturan atau tombol di header (`public/theme-init.js` mencegah kedip).
- **Pita siang hari:** dihitung untuk Yogyakarta (`src/lib/sun.ts`). Ubah `SITE` kalau alat dipindah.
- Keputusan styling ada di `DESIGN.md`, dan kekurangan backend di `BACKEND_FOLLOWUPS.md`.
