// SPDX-FileCopyrightText: 2026 Atrium contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
import '../testing/dom'
import { act } from 'react'
import { afterEach, expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanup, click, getButton, render, testSession } from '../testing/render'
import { Appearance } from './settings/Appearance'
import { chaosParticles } from './chaos'
import { getMotion, setMotion } from './theme'

afterEach(() => { cleanup(); setMotion('full') })

const press = (el: Element) => el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 50, clientY: 50 }))
const canvas = () => document.querySelector('.chaos-canvas')
const offButton = () => document.querySelector<HTMLButtonElement>('.chaos-off')

test('Chaos is stored per device and throws confetti on a press and an emoji per key; Lively stops all of it', async () => {
	const { container } = await render(<Appearance session={testSession} />)
	await click(getButton(container, 'Chaos'))
	expect(getMotion()).toBe('chaos')
	expect(localStorage.getItem('atrium.motion')).toBe('chaos')
	expect(document.documentElement.dataset.motion).toBe('chaos')
	expect(offButton()?.getAttribute('aria-label')).toContain('Calm down')

	press(document.body)
	expect(canvas()).not.toBeNull()
	expect(canvas()!.getAttribute('aria-hidden')).toBe('true')
	expect(chaosParticles()).toBeGreaterThan(0)
	const input = document.createElement('input')
	document.body.append(input)
	input.dispatchEvent(new Event('input', { bubbles: true }))
	expect(document.querySelectorAll('.chaos-emoji').length).toBe(1)
	// A checkbox is not typing.
	const box = document.createElement('input')
	box.type = 'checkbox'
	document.body.append(box)
	box.dispatchEvent(new Event('input', { bubbles: true }))
	expect(document.querySelectorAll('.chaos-emoji').length).toBe(1)

	await click(getButton(container, 'Lively'))
	expect(document.documentElement.dataset.motion).toBeUndefined()
	expect(canvas()).toBeNull()
	expect(offButton()).toBeNull()
	expect(document.querySelectorAll('.chaos-emoji').length).toBe(0)
	expect(chaosParticles()).toBe(0)
	press(document.body)
	input.dispatchEvent(new Event('input', { bubbles: true }))
	expect(canvas()).toBeNull()
	expect(document.querySelectorAll('.chaos-emoji').length).toBe(0)
})

test('the "Calm down" button turns Chaos off in one click, and the Appearance page follows', async () => {
	const { container } = await render(<Appearance session={testSession} />)
	await click(getButton(container, 'Chaos'))
	await click(offButton()!)
	expect(getMotion()).toBe('full')
	expect(localStorage.getItem('atrium.motion')).toBeNull()
	expect(offButton()).toBeNull()
	expect(getButton(container, 'Lively').getAttribute('aria-pressed')).toBe('true')
	press(document.body)
	expect(canvas()).toBeNull()
	// Calm works the same way out of Chaos.
	await act(async () => setMotion('chaos'))
	expect(offButton()).not.toBeNull()
	await click(getButton(container, 'Calm'))
	expect(offButton()).toBeNull()
})

test('with the system reduce-motion setting, Chaos does nothing at all', () => {
	const real = globalThis.matchMedia
	globalThis.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} })) as unknown as typeof matchMedia
	try {
		setMotion('chaos')
		expect(offButton()).toBeNull()
		press(document.body)
		expect(canvas()).toBeNull()
		expect(chaosParticles()).toBe(0)
	} finally {
		globalThis.matchMedia = real
	}
})

test('a click still reaches its button with Chaos on, and the confetti stays capped', () => {
	setMotion('chaos')
	let clicks = 0
	const b = document.createElement('button')
	b.addEventListener('click', () => clicks++)
	document.body.append(b)
	for (let i = 0; i < 50; i++) { press(b); b.click() }
	expect(clicks).toBe(50)
	expect(chaosParticles()).toBeGreaterThan(0)
	expect(chaosParticles()).toBeLessThanOrEqual(250)
	// The overlay and the emoji never take a pointer, and no transform is left behind by the shake.
	const css = readFileSync(join(__dirname, 'shell.css'), 'utf8')
	expect(css).toMatch(/\.chaos-canvas \{[^}]*pointer-events: none/)
	expect(css).toMatch(/\.chaos-emoji \{[^}]*pointer-events: none/)
	expect(css).toMatch(/\.chaos-shake \{ animation: chaos-shake \d+ms linear; \}/)
})
