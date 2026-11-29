// SPDX-FileCopyrightText: 2026 Wavium contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Global search in the header, against a fake server. What matters here is
// what the panel says while it does not know yet: "No results" is a statement,
// and it must not be made over a search that is still running (V4-40).
import '../testing/dom'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { fakeServer, type FakeServer } from '../testing/fakeServer'
import { cleanup, getByText, queryByText, render, type, waitFor } from '../testing/render'
import { Search } from './Search'

let server: FakeServer
beforeEach(() => { server = fakeServer() })
afterEach(() => { cleanup(); server.restore() })

const ocsOk = (data: unknown) => ({ ocs: { meta: { status: 'ok', statuscode: 200 }, data } })

test('"No results" waits for every answer, the kept texts included', async () => {
	server.on('GET', '/ocs/v2.php/search/providers', () => ocsOk([{ id: 'files', name: 'Files', icon: '', order: 5, inAppSearch: false }]))
	server.on('GET', '/ocs/v2.php/search/providers/files/search', () => ocsOk({ name: 'Files', entries: [] }))
	// The texts answer last, and they have something.
	let release = () => {}
	const held = new Promise<void>((r) => { release = r })
	server.on('GET', '/agent/v1/messages/search', async () => {
		await held
		return { results: [{ conversation_id: 'c1', conversation_name: 'Orange', sender_name: '', sender_number: '', text: 'votre facture', one_time_code: false }] }
	})

	const { container } = await render(<Search />)
	await type(container.querySelector('input')!, 'facture')
	// Files has answered with nothing, the texts have not answered at all: the
	// panel must not conclude there is nothing.
	await waitFor(() => getByText(container, 'Searching...'))
	expect(queryByText(container, /No results/)).toBeNull()

	release()
	await waitFor(() => getByText(container, 'votre facture'))
	expect(queryByText(container, /No results/)).toBeNull()
	expect(server.unhandled).toEqual([])
})

test('nothing anywhere does say so, once everything has answered', async () => {
	server.on('GET', '/ocs/v2.php/search/providers', () => ocsOk([{ id: 'files', name: 'Files', icon: '', order: 5, inAppSearch: false }]))
	server.on('GET', '/ocs/v2.php/search/providers/files/search', () => ocsOk({ name: 'Files', entries: [] }))
	server.on('GET', '/agent/v1/messages/search', () => ({ results: [] }))
	const { container } = await render(<Search />)
	await type(container.querySelector('input')!, 'zzzz')
	await waitFor(() => getByText(container, 'No results for "zzzz"'))
})
