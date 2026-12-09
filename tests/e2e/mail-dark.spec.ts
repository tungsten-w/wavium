// SPDX-FileCopyrightText: 2026 Atrium contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// MAIL-THEME-CONTRAST in a real browser: a demo mail must read in the dark theme
// (it was light text on a white frame, ~1.3:1).
import { expect, test, type Page } from '@playwright/test'

async function login(page: Page) {
	await page.goto('/login')
	await page.getByLabel('Account name or email').fill('alice')
	await page.getByLabel('Password', { exact: true }).fill('alice-demo-pass')
	await page.getByRole('button', { name: 'Log in' }).click()
	await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 60_000 })
}

function lum(rgb: string) {
	const m = rgb.match(/[\d.]+/g)!.slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
	return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]
}
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

// Uses the "Contrast check" HTML mail (a paragraph with no colour, one in #333) that
// tests/e2e/send-contrast-mail.php drops into GreenMail first (the Playwright
// container cannot reach GreenMail). Skipped when it is not there.
for (const theme of ['dark', 'light']) {
	test(`Mail: an HTML mail reads in the ${theme} theme`, async ({ page }) => {
		await login(page)
		await page.evaluate((t) => localStorage.setItem('atrium.theme', t), theme)
		await page.goto('/apps/mail')
		const row = page.getByText('Contrast check', { exact: false }).first()
		for (let i = 0; i < 6 && !(await row.isVisible()); i++) { await page.getByRole('button', { name: /refresh|sync/i }).first().click().catch(() => {}); await page.waitForTimeout(5000) }
		test.skip(!(await row.isVisible()), 'no "Contrast check" mail: run tests/e2e/send-contrast-mail.php first')
		await row.click()
		const frame = page.frameLocator('iframe.ml-body--frame').first()
		await frame.locator('p').first().waitFor({ timeout: 90_000 })
		const iframe = page.locator('iframe.ml-body--frame').first()
		// The colour behind the text: the frame's own, else (a transparent canvas only
		// when its colour scheme matches the page's) whatever is behind the iframe.
		const outer = await iframe.evaluate((f) => {
			const inner = (f as HTMLIFrameElement).contentDocument!.documentElement
			const same = getComputedStyle(inner).colorScheme === getComputedStyle(document.documentElement).colorScheme
			let e: Element | null = f, c = 'rgba(0, 0, 0, 0)'
			while (e && /rgba\(0, 0, 0, 0\)|transparent/.test(c)) { c = getComputedStyle(e).backgroundColor; e = e.parentElement }
			return same ? c : 'rgb(255, 255, 255)'
		})
		const ps = await frame.locator('p').evaluateAll((els, outerBg) => els.map((p) => {
			let e: Element | null = p, c = 'rgba(0, 0, 0, 0)'
			while (e && /rgba\(0, 0, 0, 0\)|transparent/.test(c)) { c = getComputedStyle(e).backgroundColor; e = e.parentElement }
			return { color: getComputedStyle(p).color, bg: /rgba\(0, 0, 0, 0\)|transparent/.test(c) ? outerBg : c }
		}), outer)
		await page.screenshot({ path: `results/mail-${theme}.png` })
		expect(ps.length).toBe(2)
		for (const p of ps) expect(ratio(p.color, p.bg), `${p.color} on ${p.bg}`).toBeGreaterThanOrEqual(4.5)
	})
}
