import { test, expect } from '@playwright/test'

test.describe('Home Page', () => {
  test('loads the home page and displays content', async ({ page }) => {
    await page.goto('/')

    // Check the title card is visible
    await expect(page.getByText('Loan Worksheet', { exact: true })).toBeVisible()

    // Check the description is visible
    await expect(page.getByText(/compare mortgage quotes/i)).toBeVisible()

    // Check the button is visible
    await expect(page.getByRole('link', { name: /get started/i })).toBeVisible()
  })

  test('Get Started navigates to new quote flow', async ({ page }) => {
    await page.goto('/')

    await page.getByRole('link', { name: /get started/i }).click()

    await expect(page).toHaveURL(/\/quotes\/new/)
    await expect(page.getByRole('heading', { name: /quote comparison/i })).toBeVisible()
  })
})
