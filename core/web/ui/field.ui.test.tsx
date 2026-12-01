// SPDX-FileCopyrightText: 2026 Wavium contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Text fields (V4-43). Two things are checked here, because a field can look
// wrong in two different ways:
//
//  - the component: a chat composer must still be a labelled field for anyone
//    on a screen reader, even though the label is not drawn, and it must not
//    stand at a fixed `rows` height;
//  - the stylesheet: the rules that make the difference between a field you
//    want to type in and the one we had are a few lines of CSS with nothing in
//    the DOM to assert, so they are read from ui.css itself -- the same trick
//    whatsnew.test.ts uses on CHANGELOG.md.
import '../testing/dom'
import { readFileSync } from 'node:fs'
import { afterEach, expect, test } from 'vitest'
import { cleanup, getField, render, type as typeInto } from '../testing/render'
import { TextArea, TextField } from './index'

const css = readFileSync(new URL('./ui.css', import.meta.url), 'utf8')
/** The body of one rule, by selector, with newlines flattened. */
const rule = (selector: string): string => {
	const i = css.indexOf(selector)
	expect(i, `no rule for ${selector}`).toBeGreaterThan(-1)
	return css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i)).replace(/\s+/g, ' ').trim()
}

afterEach(cleanup)

test('a chat composer is still a labelled field, and says it on screen too', async () => {
	const { container } = await render(<TextArea variant="chat" label="Message to claude-mail" placeholder="Message to claude-mail…" value="" onChange={() => {}} />)
	// The label is in the DOM and tied to the textarea: hidden is not absent.
	const field = getField(container, 'Message to claude-mail')
	expect(field.tagName).toBe('TEXTAREA')
	expect(container.querySelector('label')?.getAttribute('for')).toBe(field.id)
	expect(field.getAttribute('placeholder')).toBe('Message to claude-mail…')
	// One line to start with, not the two-to-five-line slab of a form field.
	expect(field.getAttribute('rows')).toBe('1')
	expect(container.querySelector('.at-field--chat')).not.toBeNull()
})

test('a form TextArea keeps the rows it was given, and the plain shape', async () => {
	const { container } = await render(<TextArea label="Signature" rows={6} value="" onChange={() => {}} />)
	expect(getField(container, 'Signature').getAttribute('rows')).toBe('6')
	expect(container.querySelector('.at-field--chat')).toBeNull()
})

test('typing moves the label out of the way', async () => {
	const { container } = await render(<TextField label="New tag" defaultValue="" />)
	expect(container.querySelector('.at-field__box.has-value')).toBeNull()
	await typeInto(getField(container, 'New tag'), '✅')
	// Without this the label sits on top of what you just typed.
	expect(container.querySelector('.at-field__box.has-value')).not.toBeNull()
})

test('ui.css: a textarea gets the height it asked for', () => {
	// A blanket min-height made `rows` a lie -- the assistant's two-line
	// composer was 80px of empty box. Only a textarea with no rows gets a floor.
	expect(rule('.at-field__box textarea {')).not.toMatch(/min-height/)
	expect(rule('.at-field__box textarea:not([rows])')).toMatch(/min-height: 80px/)
	expect(rule('.at-field--chat .at-field__box textarea')).toMatch(/resize: none/)
	expect(rule('.at-field--chat .at-field__box textarea')).toMatch(/max-height/)
})

test('ui.css: autofill is painted over, so a saved password is readable', () => {
	// Chrome paints its own background and text colour over the field; neither
	// follows the theme, and it animates the colour in, hence the long delay.
	const autofill = rule('.at-field__box input:-webkit-autofill,')
	expect(autofill).toMatch(/-webkit-text-fill-color: var\(--at-on-surface\)/)
	expect(autofill).toMatch(/-webkit-box-shadow: inset 0 0 0 100px var\(--at-surface-container-highest\)/)
	expect(autofill).toMatch(/transition: background-color 8640000s/)
})

test('ui.css: a placeholder is readable, and the caret is visible', () => {
	// Firefox dims a placeholder with opacity, not colour.
	expect(rule('.at-field__box ::placeholder')).toBe('color: var(--at-on-surface-variant); opacity: 1;')
	expect(rule('.at-field__box input, .at-field__box textarea, .at-field__box select')).toMatch(/caret-color: var\(--at-primary\)/)
})
