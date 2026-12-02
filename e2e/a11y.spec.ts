import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const email = process.env.E2E_EMAIL ?? ''
const password = process.env.E2E_PASSWORD ?? ''

for (const theme of ['light', 'dark'] as const) {
  test(`tanpa pelanggaran WCAG 2.2 AA (${theme})`, async ({ page }) => {
    test.skip(!email || !password, 'Set E2E_EMAIL dan E2E_PASSWORD')
    await page.goto('/login')
    await page.evaluate((t) => localStorage.setItem('solarpulse.prefs', JSON.stringify({ theme: t })), theme)
    await page.reload()
    const scan = async (where: string) => {
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
      expect(r.violations.map((v) => `${where}: ${v.id} (${v.nodes.length})`)).toEqual([])
    }
    await scan('login')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(password)
    await page.getByRole('button', { name: 'Masuk' }).click()
    await page.getByRole('heading', { name: 'Ringkasan', level: 1 }).waitFor()
    for (const [path, heading] of [['/', 'Ringkasan'], ['/riwayat?preset=24h', 'Riwayat'], ['/alert', 'Alert'], ['/pengaturan', 'Pengaturan']]) {
      await page.goto(path!)
      await page.getByRole('heading', { name: heading, level: 1 }).waitFor()
      await page.waitForTimeout(1500)
      await scan(path!)
    }
  })
}
