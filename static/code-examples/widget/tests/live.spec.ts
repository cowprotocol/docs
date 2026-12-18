import { test, expect } from '@playwright/test'
// Optional remote-render smoke only. Never click Connect, Approve, Sign, or Swap.
for (const width of [1280, 360]) {
  for (const entry of ['/', '/react.html']) {
    test(`live remote embed ${entry} at ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(entry)
      await expect(page.locator('iframe')).toHaveCount(1)
      const iframe = page.frameLocator('iframe')
      await expect(iframe.getByRole('button', { name: /connect wallet/i }).first()).toBeVisible({ timeout: 60_000 })
      await expect(page.getByRole('status')).toContainText(/^(Widget ready|Pair:)/i, { timeout: 60_000 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.screenshot({ path: testInfo.outputPath(`live-${width}.png`), fullPage: true })
    })
  }
}
