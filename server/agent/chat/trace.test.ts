// SPDX-FileCopyrightText: 2026 Wavium contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Watching an agent work (V4-40). What can break here is the reading of the
// CLI's stream-json -- the runner forwards it without looking at it, so this
// module is the only place that understands it: output stored twice, a tool
// result copied in full into a table, a credential kept, a table that grows
// without end.
import { SQL } from 'bun'
import { beforeEach, expect, test } from 'bun:test'
import { type Db, migrate, wrap } from '../db'
import { append, clip, MAX_BODY, MAX_LINES, MAX_PREVIEW, parseStream, redact, runEnded, runId, since, streamLines, TRACE_KEEP } from './trace'

let db: Db

beforeEach(async () => {
	db = wrap(new SQL('sqlite://:memory:'), 'sqlite', 'oc_')
	await migrate(db)
})

/** One real run, as `claude -p --output-format stream-json --include-partial-messages` prints it. */
const RUN = [
	'{"type":"system","subtype":"init","session_id":"s1","model":"claude-opus-5","tools":["mail_message_list"]}',
	'{"type":"stream_event","event":{"type":"content_block_delta","index":0,"delta":{"type":"thinking_delta","thinking":"Je regarde "}}}',
	'{"type":"stream_event","event":{"type":"content_block_delta","index":0,"delta":{"type":"thinking_delta","thinking":"la boite."}}}',
	'{"type":"stream_event","event":{"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":"Je "}}}',
	'{"type":"stream_event","event":{"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":"regarde."}}}',
	'{"type":"assistant","message":{"content":[{"type":"text","text":"Je regarde."},{"type":"tool_use","id":"t1","name":"mail_message_list","input":{"limit":20,"folder":"INBOX"}}]}}',
	'{"type":"user","message":{"content":[{"type":"tool_result","tool_use_id":"t1","content":[{"type":"text","text":"14 messages"}]}]}}',
	'{"type":"result","subtype":"success","is_error":false,"duration_ms":4200,"num_turns":2,"result":"14 factures taguees"}',
]

const shape = (lines: string[]) => parseStream(lines).steps.map((s) => [s.kind, s.name, s.text, s.ok ?? null])

test('a run reads as the steps a terminal would print, and the answer comes off its last line', () => {
	const { steps, answer, ended } = parseStream(RUN)
	expect(steps.map((s) => s.kind)).toEqual(['start', 'think', 'text', 'tool', 'result', 'end'])
	expect([answer, ended]).toEqual(['14 factures taguees', true])
	expect(steps.map((s) => s.text)).toEqual([
		'started on claude-opus-5',
		'Je regarde la boite.',
		'Je regarde.',
		'{"limit":20,"folder":"INBOX"}',
		'14 messages',
		'done in 4.2s',
	])
	expect([steps[3].name, steps[4].ok, steps[5].ok]).toEqual(['mail_message_list', true, true])
})

test('what the agent said is stored once: the deltas, never the message that repeats them', () => {
	// The `assistant` line carries the same sentence as the deltas before it.
	// Counting it again would print everything twice in the panel.
	expect(shape(RUN).filter((s) => s[0] === 'text')).toEqual([['text', undefined, 'Je regarde.', null]])
	// Without deltas (a runner that did not ask for partial messages) the tool
	// calls and the answer still come through.
	const quiet = RUN.filter((l) => !l.includes('stream_event'))
	expect(parseStream(quiet).steps.map((s) => s.kind)).toEqual(['start', 'tool', 'result', 'end'])
	expect(parseStream(quiet).answer).toBe('14 factures taguees')
})

test('a failed run ends as failed, and a failed tool call as a failed step', () => {
	const bad = parseStream([
		'{"type":"user","message":{"content":[{"type":"tool_result","tool_use_id":"t1","content":"no such folder","is_error":true}]}}',
		'{"type":"result","subtype":"error_max_turns","is_error":true,"duration_ms":9000}',
	])
	expect(bad.steps.map((s) => [s.kind, s.ok, s.text])).toEqual([
		['result', false, 'no such folder'],
		['end', false, 'failed after 9.0s (error_max_turns)'],
	])
	// Nothing to say, so nothing is said in the thread: the runner reports it.
	expect([bad.answer, bad.ended]).toEqual([null, true])
})

test('a line that is not ours, or too big to be a step, is skipped and does not stop the batch', () => {
	const steps = parseStream(['', 'not json at all', '{"type":"wat"}', `{"type":"user","message":{"content":[{"type":"tool_result","content":"${'x'.repeat(70_000)}"}]}}`, RUN[0]]).steps
	expect(steps.map((s) => s.kind)).toEqual(['start'])
})

test('a trace is a view of the run, not a copy of what it touched', () => {
	const big = parseStream([`{"type":"user","message":{"content":[{"type":"tool_result","tool_use_id":"t1","content":"${'m'.repeat(2000)}"}]}}`]).steps
	expect(big[0].text.length).toBeLessThan(MAX_PREVIEW + 40)
	expect(big[0].text).toContain('(+1600 chars)')
	// Tool arguments are one line, whatever the tool was given: a newline inside
	// a string stays escaped, one around the JSON itself is folded away.
	const call = parseStream(['{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Bash","input":{"command":"ls\\n  -la"}}]}}']).steps[0]
	expect(call.text.includes('\n')).toBe(false)
	expect(call.text).toBe('{"command":"ls\\n  -la"}')
})

test('anything shaped like a credential is blanked before it is stored', () => {
	expect(redact('curl -H "Authorization: Bearer agt_ABCDEFGH12345678" https://x')).not.toContain('agt_ABCDEFGH')
	expect(redact('token=hunter2secret')).toBe('token=[redacted]')
	expect(redact('sk-0123456789abcdef in the log')).toBe('[redacted] in the log')
	// It survives the trip through a step: clip() redacts what it keeps.
	expect(clip('Bearer agt_ABCDEFGH12345678', 500)).toBe('Bearer [redacted]')
	const steps = parseStream(['{"type":"stream_event","event":{"type":"content_block_delta","delta":{"type":"text_delta","text":"my token=hunter2secret"}}}']).steps
	expect(steps[0].text).toBe('my token=[redacted]')
})

test('a batch has a size, and a run has a name', () => {
	expect(streamLines('a\n\nb\n')).toEqual(['a', 'b'])
	expect(() => streamLines('x\n'.repeat(MAX_LINES + 1))).toThrow(/at most 500 lines/)
	expect(() => streamLines('y'.repeat(MAX_BODY + 1))).toThrow(/at most/)
	expect(runId('9f6e-42ab')).toBe('9f6e-42ab')
	// A run id goes in a path-free column, but it is still cleaned and capped.
	expect(runId('../../etc/passwd')).toBe('....etcpasswd')
	expect(runId('r'.repeat(90))).toHaveLength(64)
	expect(() => runId(null)).toThrow(/the id of the run/)
	expect(() => runId('   ')).toThrow(/the id of the run/)
})

test('steps come back in order, only what the panel has not seen, and never another agent\'s', async () => {
	await append(db, 'claude-mail', 'alice', 'r1', parseStream(RUN.slice(0, 3)).steps)
	await append(db, 'bobs-agent', 'bob', 'r9', parseStream(RUN.slice(0, 1)).steps)
	const first = await since(db, 'claude-mail', 0)
	expect(first.map((e) => e.kind)).toEqual(['start', 'think'])
	expect(await since(db, 'claude-mail', first[first.length - 1].seq)).toEqual([])
	await append(db, 'claude-mail', 'alice', 'r1', parseStream(RUN.slice(5)).steps)
	const next = await since(db, 'claude-mail', first[first.length - 1].seq)
	expect(next.map((e) => e.kind)).toEqual(['tool', 'result', 'end'])
	expect(next.every((e) => e.run === 'r1')).toBe(true)
	// Bob's agent kept its own, and only its own.
	expect((await since(db, 'bobs-agent', 0)).map((e) => e.run)).toEqual(['r9'])
	// The end of a run is the mark that keeps a re-sent batch from answering twice.
	expect([await runEnded(db, 'claude-mail', 'r1'), await runEnded(db, 'claude-mail', 'r2')]).toEqual([true, false])
})

test('a panel that just opened reads the tail, and the table does not grow without end', async () => {
	const many = Array.from({ length: TRACE_KEEP + 5 }, (_, i) => ({ kind: 'text' as const, text: `line ${i}` }))
	await append(db, 'claude-mail', 'alice', 'r1', many)
	const [{ n }] = await db.q<{ n: number | string }>(`SELECT COUNT(*) AS n FROM ${db.t('atrium_agent_trace')}`)
	expect(Number(n)).toBe(TRACE_KEEP)
	// Opening the panel is one small read, not every run ever.
	const tail = await since(db, 'claude-mail', 0)
	expect(tail).toHaveLength(300)
	expect(tail[tail.length - 1].text).toBe(`line ${TRACE_KEEP + 4}`)
	// And it is still the oldest-first order the panel prints.
	expect(tail[0].seq).toBeLessThan(tail[1].seq)
})
