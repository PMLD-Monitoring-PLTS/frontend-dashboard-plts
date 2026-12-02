import { defineConfig } from '@playwright/test'

// Menguji stack compose yang sedang berjalan (docker compose up -d --build).
export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:8080' },
})
