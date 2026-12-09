// SPDX-FileCopyrightText: 2026 Atrium contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// V4-CHAOS in a real browser: what the vitest DOM cannot check (canvas drawn,
// real hit-testing through the overlay, emoji on typing, "Calm down").
import { expect, test, type Page } from '@playwright/test'

async function login(page: Page) {
	await page.goto('/login')
	await page.getByLabel('Account name or email').fill('alice')
	await page.getByLabel('Password', { exact: true }).fill('alice-demo-pass')
	await page.getByRole('button', { name: 'Log in' }).click()
	await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 60_000 })
}

test('Chaos: confetti never eats a click, emoji on typing, Calm down turns it off', async ({ page }) => {
	const errors: string[] = []
	page.on('pageerror', (e) => errors.push(e.message))
	await login(page)
	await page.evaluate(() => localStorage.setItem('atrium.motion', 'chaos'))
	await page.goto('/settings/user/theming')
	await expect(page.locator('html')).toHaveAttribute('data-motion', 'chaos')
	const calm = page.getByRole('button', { name: /Calm down/ })
	await expect(calm).toBeVisible()

	// A press throws confetti over the page; the next click must still land on the page.
	await page.mouse.click(400, 300)
	const canvas = page.locator('canvas.chaos-canvas')
	await expect(canvas).toHaveCount(1)
	expect(await canvas.evaluate((c) => getComputedStyle(c).pointerEvents)).toBe('none')
	const lively = page.getByRole('button', { name: /Lively/ })
	const box = (await lively.boundingBox())!
	const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.textContent ?? '', [box.x + box.width / 2, box.y + box.height / 2])
	expect(hit).toMatch(/Lively/)
	await page.screenshot({ path: 'results/chaos-confetti.png' })

	// Typing pops emoji out of the field.
	await page.keyboard.press('Escape')
	const field = page.locator('input[type="search"], input[type="text"]').first()
	if (await field.count()) {
		await field.click()
		await field.pressSequentially('chaos', { delay: 30 })
		expect(await page.locator('.chaos-emoji').count()).toBeGreaterThan(0)
	}

	// The confetti is gone once it has fallen (the loop and the canvas only live while it flies).
	await expect(canvas).toHaveCount(0, { timeout: 10_000 })

	await calm.click()
	await expect(page.locator('html')).not.toHaveAttribute('data-motion', 'chaos')
	await expect(calm).toHaveCount(0)
	expect(await page.evaluate(() => localStorage.getItem('atrium.motion'))).toBeNull()
	expect(errors).toEqual([])
})
