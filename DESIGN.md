# DESIGN.md — SolarPulse

Sumber: riset di `../reports/Riset styling dashboard SolarPulse.md`. Inspirasi di `../design-inspiration/` hanya dipakai untuk tipografi angka dan gaya garis grafik, bukan untuk struktur halaman.

Status: **disetujui** (1 Des 2026). Tema default selalu terang; gelap hanya lewat pilihan manual. Lokasi PLTS untuk pita siang: Yogyakarta (−7,80; 110,36).

## Arah

| | |
|---|---|
| Produk | Monitor PLTS off-grid kecil. Pertanyaan utamanya: apakah sistem sehat sekarang, dan berapa energi hari ini |
| Karakter | Tenang, presisi, apa adanya |
| Dunia | Panel instrumen ruang kontrol: permukaan abu-abu hangat, tinta gelap, warna hanya untuk data dan alarm |
| Momen | (1) Diagram aliran energi Panel → Baterai ↔ Beban dengan titik yang bergerak hanya saat data segar. (2) Grafik "Hari ini" yang digarap paling teliti |
| Ciri khas | Pita siang hari (terbit–terbenam) dan garis "sekarang" di grafik Hari ini, yang menjelaskan kenapa panel 0 W di malam hari |

## Aturan warna

Warna adalah dua bahasa terpisah yang tidak pernah tampil di elemen yang sama:
1. **Identitas data:** oker (panel), teal (beban), violet (baterai). Hanya untuk garis grafik dan garis diagram alir, tidak pernah untuk tombol, latar, atau ikon chrome.
2. **Status:** amber (peringatan) dan merah (kritis). Hanya muncul saat kondisinya tidak normal, selalu dengan ikon dan teks.

Chrome sepenuhnya netral (Radix Sand). Aksen adalah tinta netral: tombol utama, nav aktif, dan focus ring. Tidak ada hijau di chrome, karena hijau berarti status Normal.

### Netral

| Token | Terang | Gelap |
|---|---|---|
| `--bg` | `#f9f9f8` | `#111110` |
| `--surface` | `#ffffff` | `#191918` |
| `--surface-2` | `#f1f0ef` | `#222221` |
| `--grid` | `#e9e8e6` | `#2a2a28` |
| `--border` | `#dad9d6` | `#3b3a37` |
| `--border-strong` | `#bcbbb5` | `#62605b` |
| `--text` | `#21201c` | `#eeeeec` |
| `--text-muted` | `#63635e` | `#b5b3ad` |
| `--text-faint` | `#8d8d86` | `#7c7b74` |
| `--accent` / `--on-accent` | `#21201c` / `#fdfdfc` | `#eeeeec` / `#111110` |

### Status

| Status | Teks/ikon terang | Latar terang | Teks/ikon gelap | Latar gelap | Ikon (lucide) | Label |
|---|---|---|---|---|---|---|
| normal | `#1A7F64` | – | `#4CC9A6` | – | titik | Normal |
| peringatan | `#94560A` | `#fff7c2` | `#F2B33D` | `#302008` | TriangleAlert | Peringatan |
| kritis | `#C8232C` | `#feebec` | `#FF7B7B` | `#3b1219` | OctagonX | Kritis |
| offline | `--text-muted` | `--surface-2`, border putus | `--text-muted` | `--surface-2` | PlugZap | Perangkat offline |
| data lama | `--text-muted` | – | `--text-muted` | – | Clock | Data lama, 3 menit yang lalu |
| belum ada data | `--text-faint` | – | `--text-faint` | – | – | Belum ada data |

### Seri grafik

| Seri | Terang | Gelap | Gaya |
|---|---|---|---|
| Panel | `#B86E00` | `#D98E2B` | solid 2 px, area 10 % |
| Beban | `#0B7A8A` | `#2FA3B3` | solid 2 px |
| Baterai | `#6E56CF` | `#B8A9FF` | putus-putus 4 3, 2 px (pembeda untuk buta warna biru-kuning) |
| Ambang | warna status | warna status | putus 2 4 + label teks "Batas kritis 11,50 V" |
| Pita siang | `--surface-2` | `--surface-2` | area tanpa garis |

Oker panel dan amber peringatan tidak pernah tampil di grafik yang sama: garis ambang hanya ada di grafik tegangan/arus baterai.

## Tipografi

- **IBM Plex Sans Variable** untuk seluruh UI. Digit tabular aktif secara default, termasuk di canvas ECharts.
- **IBM Plex Mono 500** hanya untuk angka KPI besar. Tabel dan label tetap memakai Plex Sans.
- Bobot 400/500/600. 600 hanya untuk judul halaman dan angka KPI.
- Skala (px, ukuran/line-height): 12/16 · 13/18 · 14/20 · 16/24 · 20/28 · 24/30 · 32/36. Input selalu 16 px.
- Tracking 0 sampai 16 px, −0,01em di 24, −0,02em di 32.
- Anatomi KPI: label 13 muted, lalu nilai 32 mono, lalu satuan 16 muted (dipisah U+202F), lalu baris konteks 12 px.

## Bentuk dan ruang

- Grid 4 px. Gutter 16, padding kartu 16 (ponsel) / 20 (desktop), jarak antar-section 24.
- Radius: 4 (badge), 6 (tombol, input), 10 (kartu). Nested radius = radius luar − padding, minimal 4.
- Elevasi: hairline `--border` dan langkah permukaan. Tanpa shadow, kecuali popover.
- Navigasi: sidebar 240 px di layar ≥ 1024 px (menu ber-ikon, lalu status perangkat, jeda, tema, keluar di bawah), header ringkas + bar bawah di layar kecil. Lebar konten maksimal 1440 px.

## Tata letak Ringkasan

```
Header: SolarPulse | Ringkasan Riwayat Alert Pengaturan | status perangkat, jeda, tema, keluar
[Banner status, hanya bila tidak Normal]
┌ Aliran energi (8 kol) ─────────────┬ Baterai (4 kol) ────────┐
│ node Panel → Baterai ↔ Beban       │ tegangan besar, arah,   │
│ masing-masing W, V, mA             │ indikator rentang +     │
│                                    │ tick ambang, pita SoC   │
├ Hari ini (8 kol, grafik utama) ────┼ Energi hari ini (4 kol) ┤
│ pita siang + garis sekarang        │ Wh panel/beban, cakupan │
│                                    │ Ekstrem hari ini        │
├ Alert hari ini (12 kol, tabel 5 baris) ──────────────────────┤
```

Ponsel: satu kolom dengan urutan banner, aliran energi (vertikal), baterai, grafik Hari ini (~220 px), energi & ekstrem, lalu alert dalam bentuk daftar.

## Larangan (anti-slop)

- Tidak ada gradien antar-hue, glow, shadow berwarna, blob, atau teks bergradien.
- Tidak ada deretan kartu KPI identik, pil delta "+38 %", gauge setengah lingkaran, atau bar pelangi.
- Tidak ada label HURUF KAPITAL ber-tracking, italic untuk penekanan, atau emoji.
- Tidak ada string meta yang disambung titik tengah (`A · B`), label `Kata — fragmen`, atau `→` di ujung teks link/tombol.
- Tidak ada animasi berulang kecuali titik alir saat data segar. Transisi hanya untuk color/opacity/transform dengan satu easing. `prefers-reduced-motion` mematikan semuanya, termasuk animasi ECharts.
- Copy: kalimat biasa, tanpa tanda seru, tanpa titik di label pendek, pesan error menjelaskan cara memperbaiki.

## Implementasi

- Tailwind CSS 4.3.5 (`@tailwindcss/vite`), token sebagai CSS custom properties di `src/index.css` dan dipetakan dengan `@theme inline`.
- Tema: terang secara default (tidak mengikuti sistem, karena dipakai di luar ruangan). Gelap lewat `[data-theme=dark]` yang dipasang `public/theme-init.js` sebelum render (script same-origin, lolos CSP `script-src 'self'`).
- `@base-ui/react` 1.9.0 untuk Dialog, Select, Menu, Tabs, Tooltip. Ikon dari `lucide-react` 1.85.0 (16 px, stroke 1,5, warna mengikuti teks).
- Font self-host: `@fontsource-variable/ibm-plex-sans` dan `@fontsource/ibm-plex-mono`.
- ECharts: tema dibangun dari CSS variables dan diganti dengan `chart.setTheme()` saat tema berubah. Renderer canvas, `AriaComponent` aktif.

## Review unslop (Fase 4, 1 Des 2026)

Diperiksa dengan checklist skill `unslop` pada screenshot terang/gelap dan desktop/ponsel.

- **Diperbaiki saat review:**
  - Diagram alir semula tiga baris dengan ruang kosong besar, sekarang satu baris Panel → Baterai → Beban.
  - Isi kartu Baterai yang meluber.
  - Legend grafik yang bertumpuk dengan nama sumbu.
  - Label "Sekarang" yang miring.
  - Garis batas di grafik tegangan/arus yang jatuh di luar sumbu.
  - Spasi sebelum koma di status header.
  - Animasi ping di titik status dihapus, jadi satu-satunya animasi berulang adalah titik alir.
- **Lolos:**
  - satu ramp netral dan tiga peran teks
  - aksen tinta
  - tanpa gradien, glow, atau emoji
  - ikon lucide 16/1,5
  - bobot 400–600, tanpa label huruf kapital atau italic
  - angka tabular
  - tanpa tanda seru, titik tengah, atau panah di teks link
- **Diterima dengan sadar:**
  - Tiga node diagram alir berukuran sama, karena urutan dan kabelnya adalah informasi, bukan deret kartu KPI.
  - Ikon bar navigasi ponsel 18 px (target sentuh lebih besar).
- **Uji template:** kalau nama produk diganti, layar tetap terbaca sebagai monitor PLTS karena diagram alir, pita siang hari Yogyakarta, dan indikator tegangan dengan batas. Jadi lolos.

## Logo

Matahari terbit oker (Solar) di atas garis cakrawala berwarna tinta dengan satu lonjakan denyut (Pulse). Puncak denyut memotong matahari dengan celah tipis lewat mask SVG, jadi tetap rapi di tema terang dan gelap. Komponen: `src/components/Logo.tsx` (24 px di sidebar dan login), favicon: `public/logo.svg` (garis menyesuaikan tema sistem). Kandidat lain yang dibandingkan: panel + matahari (terlalu literal, buram di 16 px) dan kurva harian (kurang jelas di ukuran kecil).
