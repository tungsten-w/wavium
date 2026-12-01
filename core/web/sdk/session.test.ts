// SPDX-FileCopyrightText: 2026 Wavium contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
import { afterEach, expect, test } from 'vitest'
import { fakeServer, type FakeServer } from '../testing/fakeServer'
import { loadSession } from './index'

let server: FakeServer | null = null
afterEach(() => { server?.restore(); server = null })

const ocsOk = (data: unknown) => ({ ocs: { meta: { status: 'ok', statuscode: 200, message: '' }, data } })
const OTHERS = ['/ocs/v2.php/cloud/capabilities', '/ocs/v2.php/core/navigation/apps', '/ocs/v2.php/core/navigation/settings', '/ocs/v2.php/core/atrium/session']

test('the session calls go out together, not after cloud/user (V4-44)', async () => {
	let othersStartedFirst = false
	server = fakeServer()
		.on('GET', '/ocs/v2.php/cloud/user', async () => {
			// Answer only once every other call is already on its way.
			for (let i = 0; i < 50 && server!.log.filter((r) => OTHERS.includes(r.path)).length < 4; i++) await new Promise((r) => setTimeout(r, 1))
			othersStartedFirst = server!.log.filter((r) => OTHERS.includes(r.path)).length === 4
			return ocsOk({ id: 'alice', displayname: 'Alice', groups: [] })
		})
		.on('GET', '/ocs/v2.php/cloud/capabilities', () => ocsOk({ capabilities: {} }))
		.on('GET', /^\/ocs\/v2\.php\/core\/navigation\/(apps|settings)$/, () => ocsOk([]))
		.on('GET', '/ocs/v2.php/core/atrium/session', () => ocsOk({ enabledApps: ['mail'], agents: [], settings: { personal: [], admin: [] }, user: { isAdmin: false, isAgent: false } }))
	const s = await loadSession()
	expect(othersStartedFirst).toBe(true)
	expect(s?.user.id).toBe('alice')
	expect(s?.enabledApps).toEqual(['mail'])
})

test('logged out: null, even though the other calls fail too', async () => {
	server = fakeServer().on('GET', /^\/ocs\/v2\.php\//, () => new Response('{}', { status: 401 }))
	expect(await loadSession()).toBeNull()
})
