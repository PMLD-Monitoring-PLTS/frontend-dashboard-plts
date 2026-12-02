import { expect, test } from '@playwright/test'

// Kredensial dibaca dari env, tidak pernah ditulis di repo:
// E2E_EMAIL=... E2E_PASSWORD=... npm run test:e2e
const email = process.env.E2E_EMAIL ?? ''
const password = process.env.E2E_PASSWORD ?? ''

test('login → ringkasan → keluar', async ({ page }) => {
  test.skip(!email || !password, 'Set E2E_EMAIL dan E2E_PASSWORD')

  await page.goto('/')
  await expect(page).toHaveURL(/\/login\?redirect=%2F/)

  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('salah-total')
  await page.getByRole('button', { name: 'Masuk' }).click()
  await expect(page.getByRole('alert')).toContainText('Email atau password salah.')

  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Masuk' }).click()
  await expect(page.getByRole('heading', { name: 'Ringkasan' })).toBeVisible()
  await expect(page.getByText(/\d+,\d{2} W/).first()).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('solarpulse.session'))).toBeNull()
  expect(await page.evaluate(() => sessionStorage.getItem('solarpulse.session'))).not.toBeNull()

  await page.getByRole('button', { name: 'Keluar' }).click()
  await expect(page).toHaveURL(/\/login/)
})
