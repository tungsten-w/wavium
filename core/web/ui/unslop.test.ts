// SPDX-FileCopyrightText: 2026 Atrium contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// UI-UNSLOP: the polish pass removed the usual "AI-made UI" tells from the
// normal UI. These read the stylesheets as text so they do not creep back.
// Chaos mode (V4-CHAOS) is messy on purpose: its rules are skipped.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const root = new URL('../../../', import.meta.url)
const files = [
	'core/web/ui/ui.css',
	'core/web/shell/shell.css',
	...readdirSync(new URL('apps/', root)).map((a) => `apps/${a}/web/style.css`).filter((f) => existsSync(new URL(f, root))),
]

/** Every innermost `selector { body }` of every file, comments dropped, Chaos rules left out. */
const rules = files.flatMap((file) => {
	const css = readFileSync(new URL(file, root), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
	return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.map((m) => ({ file, selector: m[1].trim(), body: m[2] }))
		// A rule is Chaos when its selector or its animation says so (the 🎉 on the Chaos card).
		.filter((r) => !/chaos/.test(r.selector + r.body))
})
const where = (r: { file: string, selector: string }) => `${r.file}: ${r.selector}`

test('the stylesheets were found', () => {
	expect(files.length).toBeGreaterThan(8)
	expect(rules.length).toBeGreaterThan(500)
})

test('no uppercase tracked labels: sentence case reads calmer', () => {
	expect(rules.filter((r) => /text-transform:\s*uppercase/.test(r.body)).map(where)).toEqual([])
})

test('no gradient from one hue to another on a surface', () => {
	const twoHues = (body: string) => [...body.matchAll(/linear-gradient\(([^;]*)/g)]
		.some((g) => new Set(g[1].match(/#[0-9a-f]{3,8}\b/gi) ?? []).size > 1)
	expect(rules.filter((r) => twoHues(r.body)).map(where)).toEqual([])
})

test('the login page is a flat surface, its mark one solid colour', () => {
	const body = (sel: string) => rules.filter((r) => r.selector === sel).map((r) => r.body).join(';')
	expect(body('.login')).not.toMatch(/gradient/)
	expect(body('.login-brand .mark')).not.toMatch(/gradient/)
	expect(body('.login-brand h1')).not.toMatch(/font-weight:\s*[789]00|letter-spacing:\s*-/)
})

test('no heading or label heavier than 600', () => {
	expect(rules.filter((r) => /font-weight:\s*(bold|[789]00)/.test(r.body)).map(where)).toEqual([])
})

// A loop is kept only where it says something is going on right now.
const LIVE_LOOPS = [
	'.at-spinner', // loading
	'.agentrun--live .agentrun__what', // an agent run in progress
	'.ml-st__state--ok .ml-st__dot', // classification running (the page refreshes every 10 s)
	'.ml-flow__thread', // which way mail flows in the chart (off with reduced motion)
	'.ms-bubble--sending .ms-bubble__meta::after', // a text being sent
	'.ms-qr__scan', // waiting for the phone to scan the code
	'.ms-emoji', // waiting for the tap on the phone
	'.motion-option--full .motion-swatch span', // the "Lively" option shows what it does
]

test('looping animation only on things that are live', () => {
	const loops = rules.filter((r) => /animation[^;]*\binfinite\b/.test(r.body) && !/prefers-reduced-motion|data-motion/.test(r.selector))
	expect(loops.filter((r) => !LIVE_LOOPS.includes(r.selector)).map(where)).toEqual([])
	expect(loops.some((r) => r.selector === '.at-empty .at-icon')).toBe(false)
})
