import { test, expect } from '@playwright/test'

test.describe('Home Page', () => {
  test('loads the home page and displays content', async ({ page }) => {
    await page.goto('/')

    // Check the title card is visible
    await expect(page.getByText('Loan Worksheet', { exact: true })).toBeVisible()

    // Check the description is visible
    await expect(page.getByText(/compare mortgage quotes/i)).toBeVisible()

    // Check the button is visible
    await expect(page.getByRole('button', { name: /get started/i })).toBeVisible()
  })
})
