// SPDX-FileCopyrightText: 2026 Wavium contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Talking to your own agent (V4-39) and watching it work (V4-40), without
// React: merging what polling brings back, folding the steps of a run into the
// lines a terminal would print, and saying honestly where an unanswered
// message is. The DOM is here only for localStorage, which is where the panel
// remembers who you chose.
import '../testing/dom'
import { expect, test } from 'vitest'
import {
	type ChatMessage, lastId, lastSeq, liveRun, merge, mergeTrace, readWho, runs, saveWho, STALE_RUN_S,
	timeline, traceLabel, type TraceEvent, waitingLine, WHO_KEY,
} from './chatModel'

const msg = (id: number, from: 'you' | 'agent', text = 't', taken = false): ChatMessage => ({ id, from, text, at: 1795600000 + id, taken })
const mail = { name: 'Claude Mail', paused: false }

test('polling never shows a message twice, and a row can change', () => {
	const have = [msg(1, 'you'), msg(2, 'agent')]
	expect(merge(have, []).map((m) => m.id)).toEqual([1, 2])
	expect(merge(have, [msg(3, 'agent')]).map((m) => m.id)).toEqual([1, 2, 3])
	// The same id twice is one row, and the newer copy wins: that is how
	// "not picked up" becomes "picked up" without a reload.
	const again = merge(have, [msg(1, 'you', 't', true)])
	expect([again.length, again[0].taken]).toEqual([2, true])
	// Out of order in, in order out.
	expect(merge([msg(5, 'you')], [msg(2, 'agent')]).map((m) => m.id)).toEqual([2, 5])
})

test('the next poll asks only for what is new', () => {
	expect(lastId([])).toBe(0)
	expect(lastId([msg(3, 'you'), msg(7, 'agent'), msg(5, 'you')])).toBe(7)
})

test('the line under the thread says where the message actually is', () => {
	expect(waitingLine([], mail)).toBeNull()
	// Its own answer is the end of the exchange: nothing to wait for.
	expect(waitingLine([msg(1, 'you', 'x', true), msg(2, 'agent')], mail)).toBeNull()
	expect(waitingLine([msg(1, 'you')], mail)).toBe('Waiting for Claude Mail to pick this up. It checks in regularly.')
	expect(waitingLine([msg(1, 'you', 'x', true)], mail)).toBe('Claude Mail has your message and is working on it. Its answer appears here.')
	// A paused agent will not read anything: say so instead of "waiting".
	expect(waitingLine([msg(1, 'you')], { name: 'Claude Mail', paused: true }))
		.toBe('Claude Mail is paused, so it will not read this until you resume it (Settings > Agents).')
})

test('the panel remembers who you were talking to, and falls back to the assistant', () => {
	localStorage.removeItem(WHO_KEY)
	expect(readWho()).toBe('assistant')
	saveWho('claude-mail')
	expect([localStorage.getItem(WHO_KEY), readWho()]).toEqual(['claude-mail', 'claude-mail'])
})

const ev = (seq: number, kind: TraceEvent['kind'], text = '', extra: Partial<TraceEvent> = {}): TraceEvent =>
	({ seq, run: 'r1', kind, name: null, text, ok: null, at: 1795600000 + seq, ...extra })

test('the trace is polled like the thread: nothing twice, in sequence', () => {
	const have = [ev(1, 'start'), ev(2, 'text', 'Je ')]
	expect(mergeTrace(have, []).map((e) => e.seq)).toEqual([1, 2])
	expect(mergeTrace(have, [ev(3, 'text', 'regarde.')]).map((e) => e.seq)).toEqual([1, 2, 3])
	expect(mergeTrace(have, [ev(2, 'text', 'Je ')])).toHaveLength(2)
	expect(mergeTrace([ev(5, 'end')], [ev(2, 'tool')]).map((e) => e.seq)).toEqual([2, 5])
	expect([lastSeq([]), lastSeq(have)]).toEqual([0, 2])
})

test('the steps read as runs: output in pieces becomes one line, a result closes it', () => {
	const [run] = runs([
		ev(1, 'start', 'started on claude-opus-5'),
		ev(2, 'text', 'Je '), ev(3, 'text', 'regarde.'),
		ev(4, 'tool', '{"limit":20}', { name: 'mail_message_list' }),
		ev(5, 'result', '14 messages', { ok: true }),
		ev(6, 'text', 'Fini.'),
		ev(7, 'end', 'done in 4.2s', { ok: true }),
	])
	// The two pieces of the first sentence are one line; the text after the tool
	// call is its own, because something happened in between.
	expect(run.lines.map((l) => [l.kind, l.text])).toEqual([
		['start', 'started on claude-opus-5'],
		['text', 'Je regarde.'],
		['tool', '{"limit":20}'],
		['result', '14 messages'],
		['text', 'Fini.'],
		['end', 'done in 4.2s'],
	])
	expect([run.tools, run.ok, run.endedAt]).toEqual([1, true, 1795600007])
	expect(traceLabel(run.lines[2])).toBe('mail_message_list {"limit":20}')
})

test('runs stay apart and keep the order they happened in', () => {
	const list = runs([ev(3, 'start', '', { run: 'r2' }), ev(1, 'start'), ev(2, 'end', '', { ok: true })])
	expect(list.map((r) => r.run)).toEqual(['r1', 'r2'])
	expect(list.map((r) => r.endedAt !== null)).toEqual([true, false])
})

test('a run with no result is the agent working -- unless nothing has come from it for a long time', () => {
	const open = runs([ev(1, 'start'), ev(2, 'tool')])
	expect(liveRun(open, 1795600003)?.run).toBe('r1')
	// Its runner died twenty minutes ago: the panel must stop waiting.
	expect(liveRun(open, 1795600002 + STALE_RUN_S)).toBeNull()
	expect(liveRun(runs([ev(1, 'start'), ev(2, 'end', '', { ok: true })]), 1795600003)).toBeNull()
	expect(liveRun([], 1795600003)).toBeNull()
})

test('a run is printed between the message that started it and the answer it produced', () => {
	// All in the same second, which is what a fast run looks like.
	const at = 1795600000
	const msgs: ChatMessage[] = [
		{ id: 1, from: 'you', text: 'tague', at, taken: true },
		{ id: 2, from: 'agent', text: '14 taguees', at, taken: false },
	]
	const list = runs([{ ...ev(1, 'start'), at }, { ...ev(2, 'end', '', { ok: true }), at }])
	expect(timeline(msgs, list).map((i) => (i.kind === 'run' ? 'run' : i.msg.from))).toEqual(['you', 'run', 'agent'])
	// And in plain chronological order otherwise.
	const later = runs([{ ...ev(9, 'start'), at: at + 50 }])
	expect(timeline(msgs, later).map((i) => (i.kind === 'run' ? 'run' : i.msg.from))).toEqual(['you', 'agent', 'run'])
})

test('a run on screen says where the message is better than a sentence does', () => {
	expect(waitingLine([msg(1, 'you', 'x', true)], { ...mail, live: true })).toBeNull()
	expect(waitingLine([msg(1, 'you', 'x', true)], { ...mail, live: false })).toContain('is working on it')
})
