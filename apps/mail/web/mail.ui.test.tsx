// SPDX-FileCopyrightText: 2026 Atrium contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Mail UI against a fake server (P1-6): the list, opening a mail, writing and
// sending a message, saving a draft. The fake answers like apps/mail's API.
import '../../../core/web/testing/dom'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { fakeServer, type FakeServer } from '../../../core/web/testing/fakeServer'
import { cleanup, click, flush, getButton, getByText, getField, queryByText, render, renderApp, type, waitFor } from '../../../core/web/testing/render'
import { Snackbars } from '@atrium/ui'
import MailApp, { kept } from './index'
import type { Account, Mailbox, Message, MessageBody } from './api'

const account: Account = {
	id: 1, accountId: 1, name: 'Alice', emailAddress: 'alice@atrium.test', imapHost: 'greenmail', imapPort: 3143, imapSslMode: 'none',
	imapUser: 'alice@atrium.test', smtpHost: 'greenmail', smtpPort: 3025, smtpSslMode: 'none', smtpUser: 'alice@atrium.test',
	signature: null, editorMode: 'plaintext', draftsMailboxId: 3, sentMailboxId: 2, trashMailboxId: 4, archiveMailboxId: null,
	junkMailboxId: null, snoozeMailboxId: null, showSubscribedOnly: false, aliases: [], isDelegated: false,
}
const box = (databaseId: number, name: string, specialRole: string, unread = 0): Mailbox => ({
	databaseId, id: btoa(name), name, accountId: 1, displayName: name, attributes: [], delimiter: '/', specialUse: specialRole ? [specialRole] : [],
	specialRole, mailboxes: [], syncInBackground: true, unread, shared: false,
})
const boxes = [box(1, 'INBOX', 'inbox', 1), box(2, 'Sent', 'sent'), box(3, 'Drafts', 'drafts'), box(4, 'Trash', 'trash')]
const flags = { seen: false, flagged: false, answered: false, deleted: false, draft: false, forwarded: false, hasAttachments: false, important: false }
const msg = (databaseId: number, subject: string, from: string, preview: string, seen = false): Message => ({
	databaseId, uid: databaseId, subject, dateInt: 1_794_500_000 - databaseId * 60, flags: { ...flags, seen }, from: [{ label: from.split('@')[0], email: from }],
	to: [{ label: 'Alice', email: 'alice@atrium.test' }], cc: [], bcc: [], mailboxId: 1, messageId: `<m${databaseId}@atrium.test>`, inReplyTo: null,
	threadRootId: null, previewText: preview, summary: null, encrypted: false, attachments: [],
})
const inbox = [msg(11, 'Dinner on Friday?', 'bob@atrium.test', 'Are you free on Friday evening'), msg(12, 'Your invoice', 'shop@example.org', 'Invoice #42 is attached', true)]
const body = (m: Message): MessageBody => ({
	uid: m.uid, messageId: m.messageId, from: m.from, to: m.to, replyTo: [], cc: [], bcc: [], subject: m.subject, dateInt: m.dateInt,
	body: `<p>${m.previewText} — full text of ${m.subject}.</p>`, hasHtmlBody: true, attachments: [], inlineAttachments: [], accountId: 1, mailboxId: 1,
	databaseId: m.databaseId, isSenderTrusted: false, atriumCopy: { source: 'atrium', goneFromServer: false, text: true, full: true },
})

let server: FakeServer

beforeEach(() => {
	// Mail remembers the last filter per device (V4-23): each test starts fresh.
	localStorage.clear()
	// What Mail keeps across app switches (V4-45) is module state: each test starts without it.
	Object.assign(kept, { accounts: null, boxes: [], pages: new Map(), triage: {}, curatedLoaded: false })
	server = fakeServer()
		.on('GET', '/apps/mail/api/accounts', () => [account])
		.on('GET', '/apps/mail/api/mailboxes', () => ({ id: 1, email: account.emailAddress, mailboxes: boxes, delimiter: '/' }))
		.on('GET', '/apps/mail/api/outbox', () => ({ messages: [] }))
		.on('GET', /^\/apps\/mail\/api\/preferences\/(.+)$/, () => ({ value: '' }))
		// The default Inbox view is "Curated": the label list over the inbox folders.
		// One page: asking for the next one (cursor) gets nothing more.
		.on('GET', '/apps/mail/api/triage/list', (req) => req.query.has('cursor') ? [] : inbox)
		.on('GET', '/apps/mail/api/messages', (req) => req.query.has('cursor') ? [] : inbox)
		.on('GET', '/apps/mail/api/triage/messages', () => ({}))
		.on('GET', '/apps/mail/api/triage/status', () => ({ enabled: false }))
		.on('POST', /^\/apps\/mail\/api\/mailboxes\/\d+\/sync$/, () => ({ newMessages: [], changedMessages: [], vanishedMessages: [], stats: { total: 2, unread: 1 } }))
		.on('GET', /^\/apps\/mail\/api\/messages\/(\d+)\/body$/, (_r, [id]) => body(inbox.find((m) => m.databaseId === Number(id))!))
		.on('PUT', /^\/apps\/mail\/api\/messages\/(\d+)\/flags$/, () => ({}))
		.on('GET', /^\/apps\/mail\/api\/messages\/\d+\/thread$/, () => [])
})

afterEach(() => {
	cleanup()
	server.restore()
})

test('the inbox lists the mails with sender, address and subject', async () => {
	const { container } = await renderApp('mail', MailApp.Component!, '/')
	// Opens on Inbox (the merged view) once accounts and folders are in.
	await waitFor(() => getByText(container, 'Dinner on Friday?'))
	expect(location.pathname).toBe('/apps/mail/view/inbox')
	expect(getByText(container, 'Your invoice')).toBeTruthy()
	// The sender address is always shown (scam check, user request 2026-11-01).
	expect(getByText(container, 'shop@example.org')).toBeTruthy()
	expect(container.querySelector('.ml-message--unread')?.textContent).toContain('Dinner on Friday?')
	// Curated: asks the label list for the inbox folder, hiding ads/spam/newsletter/social.
	const list = server.calls('GET', '/apps/mail/api/triage/list')[0]
	expect(list.query.get('mailboxIds')).toBe('1')
	expect(list.query.get('exclude')).toBe('ads,spam,newsletter,social')
	expect(server.unhandled.map((r) => `${r.method} ${r.path}`)).toEqual([])
})

test('a filter that hides everything says so, and offers the way out (V4-23)', async () => {
	// Curated finds nothing; the folder itself is not empty.
	server.on('GET', '/apps/mail/api/triage/list', () => [])
	const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(container, /No message matches Curated/))
	expect(queryByText(container, 'This folder is empty'), 'an empty filter is not an empty folder').toBeNull()

	await click(getButton(container, 'See all mail'))
	await waitFor(() => getByText(container, 'Dinner on Friday?'))
	// "See all" means the plain list, with no label filter on it.
	expect(server.calls('GET', '/apps/mail/api/messages').some((c) => !c.query.has('cursor'))).toBe(true)
	expect(server.unhandled.map((r) => `${r.method} ${r.path}`)).toEqual([])
})

test('an empty folder still reads as an empty folder', async () => {
	server
		.on('GET', '/apps/mail/api/triage/list', () => [])
		.on('GET', '/apps/mail/api/messages', () => [])
	const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(container, 'This folder is empty'))
	expect(queryByText(container, 'See all mail')).toBeNull()
})

test('the filter chosen last time is the one Mail opens on (V4-23)', async () => {
	const first = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(first.container, 'Dinner on Friday?'))
	await click(getButton(first.container, 'All'))
	await waitFor(() => server.calls('GET', '/apps/mail/api/messages').length > 0)
	cleanup()

	const again = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(again.container, 'Dinner on Friday?'))
	expect(again.container.querySelector('.ml-chip--on')?.textContent, 'back on All, not on Curated').toBe('All')
})

test('Favorites lists starred mail by its flag when the server has no Starred folder (V4-23)', async () => {
	const starred = { ...msg(21, 'Photos des vacances', 'maman@example.org', 'les photos de l’été', true), flags: { ...flags, flagged: true, seen: true } }
	// GreenMail, Orange, Free...: no \Flagged folder in the list, so the flag is all there is.
	// The cursor check matters: without it the "load more" sentinel pages forever.
	server.on('GET', '/apps/mail/api/triage/list', (req) => req.query.has('cursor') ? [] : (req.query.get('flagged') === '1' ? [starred] : inbox))
	const { container } = await renderApp('mail', MailApp.Component!, '/view/starred')
	await waitFor(() => getByText(container, 'Photos des vacances'))

	const asked = server.calls('GET', '/apps/mail/api/triage/list').find((c) => c.query.get('flagged') === '1')!
	// Every folder of the account except Trash (4): a mail you threw away is not a favourite.
	expect(asked.query.get('mailboxIds')).toBe('1,2,3')
	expect(asked.query.get('exclude'), 'and Curated does not apply: a starred ad is still starred').toBeNull()
	expect(server.unhandled.map((r) => `${r.method} ${r.path}`)).toEqual([])
})

test('Favorites with nothing starred says so, instead of looking like an empty folder', async () => {
	server.on('GET', '/apps/mail/api/triage/list', (req) => req.query.has('cursor') || req.query.get('flagged') === '1' ? [] : inbox)
	const { container } = await renderApp('mail', MailApp.Component!, '/view/starred')
	await waitFor(() => getByText(container, 'No favorites yet'))
	expect(queryByText(container, 'See all mail'), 'nothing is being filtered out: there is nothing starred').toBeNull()
})

test('opening a mail shows it and marks it read', async () => {
	const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(container, 'Dinner on Friday?'))
	await click(getByText(container, 'Dinner on Friday?').closest('button')!)
	await waitFor(() => server.calls('GET', '/apps/mail/api/messages/11/body').length === 1)
	expect(location.pathname).toBe('/apps/mail/view/inbox/thread/11')
	const reader = container.querySelector('[aria-label="Message"]')!
	await waitFor(() => getByText(reader, 'Dinner on Friday?'))
	expect(reader.textContent).toContain('bob@atrium.test')
	await waitFor(() => server.calls('PUT', '/apps/mail/api/messages/11/flags').length === 1)
	expect(server.calls('PUT', '/apps/mail/api/messages/11/flags')[0].body).toEqual({ flags: { seen: true } })
	expect(server.unhandled.map((r) => `${r.method} ${r.path}`)).toEqual([])
})

test('writing and sending a message goes through the outbox', async () => {
	server
		.on('POST', '/apps/mail/api/outbox', (req) => ({ id: 77, ...(req.body as object) }))
		.on('POST', '/apps/mail/api/outbox/77', () => ({}))
	const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(container, 'Dinner on Friday?'))
	await click(getButton(container, 'New message'))
	const dialog = await waitFor(() => document.querySelector<HTMLElement>('.ml-composer') ?? document.querySelector<HTMLElement>('[role=dialog]'))
	await type(getField(dialog, 'To'), 'Bob <bob@atrium.test>')
	await type(getField(dialog, 'Subject'), 'Re: Dinner')
	await type(getField(dialog, 'Message'), 'Yes, Friday works.')
	await click(getButton(dialog, 'Send'))
	await waitFor(() => server.calls('POST', '/apps/mail/api/outbox/77').length === 1)
	const created = server.calls('POST', '/apps/mail/api/outbox')[0].body as Record<string, unknown>
	expect(created).toMatchObject({ accountId: 1, subject: 'Re: Dinner', bodyPlain: 'Yes, Friday works.', isHtml: false, to: [{ label: 'Bob', email: 'bob@atrium.test' }] })
	// The composer closes once the message is handed to the outbox.
	await waitFor(() => !document.querySelector('.ml-composer'))
	expect(server.unhandled.map((r) => `${r.method} ${r.path}`)).toEqual([])
})

test('a message without recipient is not sent', async () => {
	const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(container, 'Dinner on Friday?'))
	await click(getButton(container, 'New message'))
	const dialog = await waitFor(() => document.querySelector<HTMLElement>('.ml-composer') ?? document.querySelector<HTMLElement>('[role=dialog]'))
	await type(getField(dialog, 'Subject'), 'No one')
	await click(getButton(dialog, 'Send'))
	await new Promise((r) => setTimeout(r, 50))
	expect(server.calls('POST', '/apps/mail/api/outbox')).toEqual([])
})

test('save draft sends the fields to the draft endpoint', async () => {
	server.on('POST', '/apps/mail/api/accounts/1/draft', () => ({ id: 501 }))
	const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(container, 'Dinner on Friday?'))
	await click(getButton(container, 'New message'))
	const dialog = await waitFor(() => document.querySelector<HTMLElement>('.ml-composer') ?? document.querySelector<HTMLElement>('[role=dialog]'))
	await type(getField(dialog, 'To'), 'carol@example.org')
	await type(getField(dialog, 'Subject'), 'Plan')
	await type(getField(dialog, 'Message'), 'Draft text')
	await click(getButton(dialog, 'Save draft'))
	await waitFor(() => server.calls('POST', '/apps/mail/api/accounts/1/draft').length === 1)
	expect(server.calls('POST', '/apps/mail/api/accounts/1/draft')[0].body).toMatchObject({ subject: 'Plan', body: 'Draft text', to: 'carol@example.org', isHtml: false })
	expect(queryByText(document.body, 'Could not')).toBeNull()
})

test('suggest a reply: the AI text lands in the composer, nothing is sent', async () => {
	server.on('POST', '/agent/v1/reply/suggest', () => ({ subject: 'Re: Dinner on Friday?', body: 'Yes, Friday works for me.', model: 'mock-1', draft_key: '', sent: false }))
	const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(container, 'Dinner on Friday?'))
	await click(getByText(container, 'Dinner on Friday?').closest('button')!)
	const reader = await waitFor(() => container.querySelector('[aria-label="Message"]'))
	await click(await waitFor(() => getButton(reader, 'Suggest a reply')))
	const dialog = await waitFor(() => document.querySelector<HTMLElement>('.ml-composer'))
	const call = server.calls('POST', '/agent/v1/reply/suggest')[0]
	expect(call.body).toEqual({ db_id: 11, save: false })
	expect(call.headers.get('ocs-apirequest')).toBe('true')
	expect((getField(dialog, 'Subject') as HTMLInputElement).value).toBe('Re: Dinner on Friday?')
	expect((getField(dialog, 'Message') as HTMLTextAreaElement).value).toMatch(/^Yes, Friday works for me\.[\s\S]*wrote:\n> /)
	expect((getField(dialog, 'To') as HTMLInputElement).value).toContain('bob@atrium.test')
	expect(server.calls('POST', '/apps/mail/api/outbox')).toHaveLength(0)
})

test('suggest a reply without an AI opens nothing', async () => {
	server.on('POST', '/agent/v1/reply/suggest', () => new Response(JSON.stringify({ error: { message: 'No AI is set up for drafting: add one in Settings > AI' } }), { status: 503, headers: { 'content-type': 'application/json' } }))
	const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(container, 'Dinner on Friday?'))
	await click(getByText(container, 'Dinner on Friday?').closest('button')!)
	const reader = await waitFor(() => container.querySelector('[aria-label="Message"]'))
	await click(await waitFor(() => getButton(reader, 'Suggest a reply')))
	await waitFor(() => server.calls('POST', '/agent/v1/reply/suggest').length === 1)
	// The error goes to a toast (the shell shows it); the composer never opens and the button is usable again.
	await waitFor(() => !(getButton(reader, 'Suggest a reply') as HTMLButtonElement).disabled)
	expect(document.querySelector('.ml-composer')).toBeNull()
})

test('delete moves to Trash with Undo; Undo syncs Trash and puts the mail back', async () => {
	server
		.on('DELETE', '/apps/mail/api/messages/11', () => ({}))
		.on('POST', '/agent/v1/mail/undo-delete', () => ({ restored: true, to: 1 }))
	const bar = await render(<Snackbars />)
	const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(container, 'Dinner on Friday?'))
	await click(getByText(container, 'Dinner on Friday?').closest('button')!)
	const reader = await waitFor(() => container.querySelector('[aria-label="Message"]'))
	await click(getButton(reader, 'Delete message'))
	await waitFor(() => server.calls('DELETE', '/apps/mail/api/messages/11').length === 1)
	await waitFor(() => getByText(document.body, 'Moved to Trash'))
	expect(server.calls('POST', '/agent/v1/mail/undo-delete')).toHaveLength(0)
	await click(getButton(document.body, 'Undo'))
	await waitFor(() => server.calls('POST', '/agent/v1/mail/undo-delete').length === 1)
	// Trash (4) is synced first, then the mail is looked up by its Message-ID and sent back to INBOX (1).
	expect(server.calls('POST', '/apps/mail/api/mailboxes/4/sync')).toHaveLength(1)
	expect(server.calls('POST', '/agent/v1/mail/undo-delete')[0].body).toEqual({ account: 1, message_id: expect.any(String), to: 1 })
	await waitFor(() => getByText(document.body, 'Message restored'))
	void bar
})

test('To suggests contacts after two letters; picking one completes the last address', async () => {
	server.on('GET', '/apps/mail/api/autoComplete', (req) => req.query.get('term') === 'bo' ? [{ id: 1, label: 'Bob Durand', email: 'bob@atrium.test' }, { id: 2, label: 'bob2@x.test', email: 'bob2@x.test' }] : [])
	const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(container, 'Dinner on Friday?'))
	await click(getButton(container, 'New message'))
	const dialog = await waitFor(() => document.querySelector<HTMLElement>('.ml-composer'))
	const to = getField(dialog, 'To') as HTMLInputElement
	to.focus()
	await type(to, 'claire@x.test, bo')
	const list = await waitFor(() => dialog.querySelector('[aria-label="To suggestions"]'))
	expect(server.calls('GET', '/apps/mail/api/autoComplete').at(-1)!.query.get('term')).toBe('bo')
	expect(list.textContent).toContain('bob@atrium.test')
	await click(getByText(list as HTMLElement, 'Bob Durand').closest('button')!)
	expect(to.value).toBe('claire@x.test, Bob Durand <bob@atrium.test>, ')
	await waitFor(() => !dialog.querySelector('[aria-label="To suggestions"]'))
})

test('the reader lists the other messages of the conversation; one click opens one', async () => {
	server.on('GET', '/apps/mail/api/messages/11/thread', () => [inbox[0], { ...inbox[1], databaseId: 12, previewText: 'Earlier: shall we?' }])
	const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(container, 'Dinner on Friday?'))
	await click(getByText(container, 'Dinner on Friday?').closest('button')!)
	const conv = await waitFor(() => container.querySelector('[aria-label="Conversation"]'))
	expect(conv.textContent).toContain('1 other message in this conversation')
	expect(conv.textContent).toContain('Earlier: shall we?')
	await click(conv.querySelector('button')!)
	await waitFor(() => location.pathname === '/apps/mail/view/inbox/thread/12')
})

test('snooze: the first time creates the Snoozed folder, then snoozes the mail', async () => {
	server
		.on('POST', '/apps/mail/api/mailboxes', () => box(9, 'Snoozed', ''))
		.on('PATCH', '/apps/mail/api/accounts/1', () => ({ ...account, snoozeMailboxId: 9 }))
		.on('POST', '/apps/mail/api/messages/11/snooze', () => ({}))
	const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(container, 'Dinner on Friday?'))
	await click(getByText(container, 'Dinner on Friday?').closest('button')!)
	const reader = await waitFor(() => container.querySelector('[aria-label="Message"]'))
	await click(getButton(reader, 'More actions'))
	await click(await waitFor(() => getByText(document.body, 'Snooze…')))
	await click(await waitFor(() => getButton(document.body, 'Tomorrow morning (08:00)')))
	await waitFor(() => server.calls('POST', '/apps/mail/api/messages/11/snooze').length === 1)
	expect(server.calls('POST', '/apps/mail/api/mailboxes')[0].body).toEqual({ accountId: 1, name: 'Snoozed' })
	expect(server.calls('PATCH', '/apps/mail/api/accounts/1')[0].body).toEqual({ snoozeMailboxId: 9 })
	const s = server.calls('POST', '/apps/mail/api/messages/11/snooze')[0].body as { unixTimestamp: number, destMailboxId: number }
	expect(s.destMailboxId).toBe(9)
	expect(new Date(s.unixTimestamp * 1000).getHours()).toBe(8)
	await waitFor(() => !getByText(container, 'Your invoice') || !queryByText(container, 'Dinner on Friday?') ? true : null)
})

test('tags: chips in the list; Tags… adds one, creates a new one', async () => {
	const work = { id: 2, displayName: 'Work', imapLabel: '$label2', color: '#2e7d32' }
	inbox[1] = { ...inbox[1], tags: { $label2: work } }
	server
		.on('GET', '/apps/mail/api/tags', () => [work, { id: 4, displayName: 'To Do', imapLabel: '$label4', color: '#c62828' }])
		.on('PUT', '/apps/mail/api/messages/11/tags/%24label4', () => ({}))
		.on('PUT', /^\/apps\/mail\/api\/messages\/11\/tags\/.+$/, () => ({}))
		.on('POST', '/apps/mail/api/tags', (req) => ({ id: 9, displayName: (req.body as { displayName: string }).displayName, imapLabel: 'urgent_1', color: '#0b6aa8' }))
	const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(container, 'Your invoice'))
	expect(container.querySelector('.ml-utag')?.textContent).toBe('Work')
	await click(getByText(container, 'Dinner on Friday?').closest('button')!)
	const reader = await waitFor(() => container.querySelector('[aria-label="Message"]'))
	await click(getButton(reader, 'More actions'))
	await click(await waitFor(() => getByText(document.body, 'Tags…')))
	const todo = await waitFor(() => getByText(document.body, 'To Do').closest('label')!.querySelector('input')!)
	await click(todo)
	await waitFor(() => server.calls('PUT').some((c) => c.path.includes('/messages/11/tags/')))
	await type(getField(document.body, 'New tag'), 'Urgent')
	await click(getButton(document.body, 'Add'))
	await waitFor(() => server.calls('POST', '/apps/mail/api/tags').length === 1)
	expect(server.calls('POST', '/apps/mail/api/tags')[0].body).toMatchObject({ displayName: 'Urgent' })
	await waitFor(() => server.calls('PUT').filter((c) => c.path.includes('/messages/11/tags/')).length === 2)
	delete (inbox[1] as { tags?: unknown }).tags
})

test('✅: one press marks a mail done, a second one takes it back', async () => {
	// V4-41: the ✅ tag is one of Mail's own, so the press is a keyword write
	// ($done) -- the same call the Tags dialog makes, and the mail server gets it.
	const done = { id: 7, displayName: '✅', imapLabel: '$done', color: '#2e7d32' }
	server
		.on('PUT', '/apps/mail/api/messages/11/tags/%24done', () => done)
		.on('DELETE', '/apps/mail/api/messages/11/tags/%24done', () => done)
	const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(container, 'Dinner on Friday?'))
	const row = getByText(container, 'Dinner on Friday?').closest('li')!
	await click(getButton(row, 'Mark as done'))
	await waitFor(() => server.calls('PUT', '/apps/mail/api/messages/11/tags/%24done').length === 1)
	// The chip appears, and the button now offers to undo it.
	await waitFor(() => getByText(row, '✅'))
	await click(getButton(row, 'Not done after all'))
	await waitFor(() => server.calls('DELETE', '/apps/mail/api/messages/11/tags/%24done').length === 1)
	await waitFor(() => queryByText(row, '✅') ? null : true)
})

test('formatting: the message goes out as HTML with a plain-text part', async () => {
	server
		.on('POST', '/apps/mail/api/outbox', (req) => ({ id: 78, ...(req.body as object) }))
		.on('POST', '/apps/mail/api/outbox/78', () => ({}))
	const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(container, 'Dinner on Friday?'))
	await click(getButton(container, 'New message'))
	const dialog = await waitFor(() => document.querySelector<HTMLElement>('.ml-composer'))
	await type(getField(dialog, 'To'), 'bob@atrium.test')
	await type(getField(dialog, 'Message'), 'Hello')
	await click(getButton(dialog, 'Formatting'))
	const area = await waitFor(() => dialog.querySelector<HTMLElement>('[role="textbox"][aria-label="Message"]'))
	expect(area.innerHTML).toBe('Hello')
	area.innerHTML = 'Hello <b>Bob</b>'
	area.dispatchEvent(new InputEvent('input', { bubbles: true }))
	await new Promise((r) => setTimeout(r, 20))
	await click(getButton(dialog, 'Send'))
	await waitFor(() => server.calls('POST', '/apps/mail/api/outbox/78').length === 1)
	expect(server.calls('POST', '/apps/mail/api/outbox')[0].body).toMatchObject({ isHtml: true, bodyHtml: 'Hello <b>Bob</b>', bodyPlain: 'Hello Bob' })
})

test('opening a folder syncs it at once: a mail just filed there by a rule shows without waiting a minute', async () => {
	const filed = msg(13, 'Filed by a rule', 'factures@example.com', 'Invoice of November')
	// The folder starts empty in Wavium's list; the server already has the filed mail.
	let synced = false
	server.restore()
	server = fakeServer()
		.on('POST', '/apps/mail/api/mailboxes/2/sync', () => { synced = true; return { newMessages: [filed], changedMessages: [], vanishedMessages: [], stats: { total: 1, unread: 1 } } })
		.on('GET', '/apps/mail/api/triage/list', (req) => req.query.has('cursor') || !synced ? [] : [filed])
		.on('GET', '/apps/mail/api/messages', (req) => req.query.has('cursor') || !synced ? [] : [filed])
		.on('GET', '/apps/mail/api/accounts', () => [account])
		.on('GET', '/apps/mail/api/mailboxes', () => ({ id: 1, email: account.emailAddress, mailboxes: boxes, delimiter: '/' }))
		.on('GET', '/apps/mail/api/outbox', () => ({ messages: [] }))
		.on('GET', /^\/apps\/mail\/api\/preferences\/(.+)$/, () => ({ value: '' }))
		.on('GET', '/apps/mail/api/triage/messages', () => ({}))
		.on('GET', '/apps/mail/api/triage/status', () => ({ enabled: false }))
	const { container } = await renderApp('mail', MailApp.Component!, '/box/2')
	await waitFor(() => getByText(container, 'Filed by a rule'), 3000)
	expect(server.calls('POST', '/apps/mail/api/mailboxes/2/sync').length).toBeGreaterThanOrEqual(1)
})

test('the merged Inbox syncs its folders once when it opens', async () => {
	const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(container, 'Dinner on Friday?'))
	await waitFor(() => server.calls('POST', '/apps/mail/api/mailboxes/1/sync').length >= 1 || null, 3000)
})

test('coming back to Mail shows the last list at once, then refreshes it (V4-45)', async () => {
	const first = await renderApp('mail', MailApp.Component!, '/view/inbox')
	await waitFor(() => getByText(first.container, 'Dinner on Friday?'))
	first.unmount()
	// The shell remounts Mail on an app switch; this time the server takes its time.
	const answers: (() => void)[] = []
	const slow = <T,>(value: T) => new Promise<T>((resolve) => { answers.push(() => resolve(value)) })
	server
		.on('GET', '/apps/mail/api/accounts', () => slow([account]))
		.on('GET', '/apps/mail/api/mailboxes', () => slow({ id: 1, email: account.emailAddress, mailboxes: boxes, delimiter: '/' }))
		.on('GET', '/apps/mail/api/triage/list', () => slow([msg(13, 'Brand new', 'carol@atrium.test', 'Hello'), ...inbox]))
	const listsBefore = server.calls('GET', '/apps/mail/api/triage/list').length
	const again = await renderApp('mail', MailApp.Component!, '/view/inbox')
	// Painted from memory, with no answer from the server yet.
	expect(getByText(again.container, 'Dinner on Friday?')).toBeTruthy()
	expect(queryByText(again.container, 'Brand new')).toBeNull()
	// And still asked again: the fresh page replaces the kept one.
	await waitFor(() => server.calls('GET', '/apps/mail/api/triage/list').length > listsBefore || null)
	for (const answer of answers.splice(0)) answer()
	await waitFor(() => getByText(again.container, 'Brand new'))
})

// MAIL-THEME-CONTRAST: in dark theme HTML mail was light text on the frame's white canvas (~1.3:1).
describe('the mail body is readable in both themes', () => {
	// The shell's theme as core/web/ui/ui.css sets it: body = surface / on-surface, color-scheme on :root.
	const shellCss = ":root{color-scheme:light} body{background:#f8f9fc;color:#191c20} :root[data-theme='dark']{color-scheme:dark} :root[data-theme='dark'] body{background:#111418;color:#e1e2e8}"
	let sheet: HTMLStyleElement
	beforeEach(() => { sheet = document.head.appendChild(document.createElement('style')); sheet.textContent = shellCss })
	// Unmount first: a theme change on a mounted reader is an update outside act().
	afterEach(() => { cleanup(); sheet.remove(); delete document.documentElement.dataset.theme })

	const rgb = (c: string) => c.startsWith('#')
		? (c.length === 4 ? [...c.slice(1)].map((h) => parseInt(h + h, 16)) : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)))
		: c.match(/\d+/g)!.slice(0, 3).map(Number)
	const lum = (c: string) => {
		const [r, g, b] = rgb(c).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 })
		return 0.2126 * r + 0.7152 * g + 0.0722 * b
	}
	const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
	/** Text, link and the background a reader really sees in the frame, from its srcdoc and the shell's styles. */
	function seen(doc: string) {
		const rules: Record<string, Record<string, string>> = {}
		for (const [, sel, decls] of doc.match(/<style>(.*)<\/style>/)![1].matchAll(/([^{}]+)\{([^}]*)\}/g)) {
			for (const d of decls.split(';')) { const i = d.indexOf(':'); if (i > 0) (rules[sel.trim()] ??= {})[d.slice(0, i).trim()] = d.slice(i + 1).trim() }
		}
		const scheme = rules.html?.['color-scheme'] ?? 'normal'
		const dark = scheme === 'dark'
		const shellDark = getComputedStyle(document.documentElement).colorScheme === 'dark'
		// No background of its own: the frame is see-through only when its color-scheme matches the page's,
		// otherwise the browser paints an opaque canvas of the frame's scheme.
		const bg = rules.html?.background ?? rules.body?.background
			?? (dark === shellDark ? getComputedStyle(document.body).backgroundColor : (dark ? '#121212' : '#ffffff'))
		const text = rules.body?.color ?? rules.html?.color ?? (dark ? '#ffffff' : '#000000')
		const link = rules.a?.color === 'inherit' ? text : rules.a?.color ?? '#0000ee'
		return { text, link, bg }
	}
	async function open(hasHtmlBody: boolean, theme: 'light' | 'dark') {
		document.documentElement.dataset.theme = theme
		server.on('GET', /^\/apps\/mail\/api\/messages\/(\d+)\/body$/, () => ({ ...body(inbox[0]), hasHtmlBody }))
		const { container } = await renderApp('mail', MailApp.Component!, '/view/inbox/thread/11')
		await waitFor(() => container.querySelector('iframe[srcdoc]'))
		return container.querySelector('iframe')!
	}
	const readable = (frame: HTMLIFrameElement) => {
		const s = seen(frame.getAttribute('srcdoc')!)
		expect(ratio(s.text, s.bg), `text ${s.text} on ${s.bg}`).toBeGreaterThanOrEqual(4.5)
		expect(ratio(s.link, s.bg), `link ${s.link} on ${s.bg}`).toBeGreaterThanOrEqual(4.5)
		return s
	}

	for (const theme of ['light', 'dark'] as const) {
		test(`HTML mail is a white sheet with dark text (${theme} theme)`, async () => {
			const frame = await open(true, theme)
			expect(readable(frame).bg).toBe('#fff')
			expect(frame.className).toContain('ml-body--sheet')
		})
		test(`plain mail follows the theme (${theme} theme)`, async () => {
			const frame = await open(false, theme)
			expect(readable(frame).bg).toBe(getComputedStyle(document.body).backgroundColor)
			expect(frame.className).not.toContain('ml-body--sheet')
		})
	}

	test('plain mail takes the new colours when the theme changes', async () => {
		const frame = await open(false, 'light')
		const before = readable(frame).text
		document.documentElement.dataset.theme = 'dark'
		await flush()
		await waitFor(() => !frame.getAttribute('srcdoc')!.includes(before))
		expect(readable(frame).text).toBe('#e1e2e8')
	})
})
