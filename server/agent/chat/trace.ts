// SPDX-FileCopyrightText: 2026 Wavium contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Seeing what an agent is doing while it answers (V4-40). V4-39 gave the owner
// a thread with their own agent, but only its final text ever appeared, so a
// run that takes a minute looked like nothing happening.
//
// The direction of the connection does not change (ADR 0011): the agent still
// asks. What changes is that its runner forwards the Claude CLI's
// `--output-format stream-json` lines as they come, and this module turns them
// into an append-only trace the panel polls:
//
//   POST /agent/v1/chat/-/trace?run=<id>   newline-delimited stream-json
//
// Parsing JSON in `sh` is where such runners rot, which is why V4-39 gave the
// runner a plain-text surface. So the runner parses nothing: it pipes the lines
// through, and the parsing happens here, where JSON is free. That also means
// the answer itself is read off the run's `result` line, so a streaming runner
// has nothing left to compose.
//
// A trace is a *view* of a run, never a second copy of what it touched: text is
// capped, tool arguments and results are short previews, and anything shaped
// like a credential is redacted before it is stored.
import { type Db, num } from '../db'
import { AgentError, nowSec } from '../util'

/** Steps of a run, in the order a terminal would print them. */
export type TraceKind = 'start' | 'think' | 'text' | 'tool' | 'result' | 'end'

export interface TraceEvent {
	seq: number
	run: string
	kind: TraceKind
	name: string | null
	text: string
	ok: boolean | null
	at: number
}

/** A step on its way in, before the table gives it a sequence. */
export interface NewStep { kind: TraceKind, name?: string | null, text: string, ok?: boolean | null }

/** Longest stream-json line we will look at. Past this, the line is a payload, not a step. */
export const MAX_LINE = 64_000
/** Longest answer or thought preview kept for one step. */
export const MAX_SAY = 4000
/** Tool arguments and tool results are previews: enough to know what happened. */
export const MAX_PREVIEW = 400
/** Most lines one POST may carry. The runner flushes well below this. */
export const MAX_LINES = 500
/** Longest body one POST may carry, so a runaway tool result cannot fill the table. */
export const MAX_BODY = 1_000_000
/** Steps kept per agent. Older ones are dropped on write: this is chatter, not a record. */
export const TRACE_KEEP = 2000
/** Steps one poll carries, and how far back a panel that just opened can see. */
export const TRACE_PAGE = 300

const T = (db: Db) => db.t('atrium_agent_trace')

interface TraceRow {
	id: number | string
	run: string
	kind: string
	name: string | null
	body: string
	ok: number | string | null
	created_at: number | string
}

const event = (r: TraceRow): TraceEvent => ({
	seq: num(r.id),
	run: r.run,
	kind: r.kind as TraceKind,
	name: r.name,
	text: r.body,
	ok: r.ok === null || r.ok === undefined ? null : num(r.ok) === 1,
	at: num(r.created_at),
})

/**
 * Credential-shaped text, blanked. A trace is shown in a browser and kept in a
 * table, so a token that wanders into a tool argument must not be stored.
 */
export function redact(text: string): string {
	return text
		.replace(/\b(?:Bearer|Basic)\s+[\w.~+/=-]{8,}/gi, (m) => `${m.split(/\s+/)[0]} [redacted]`)
		.replace(/\b(?:agt|sk|ghp|gho|xox[baprs])[-_][A-Za-z0-9_-]{8,}/g, '[redacted]')
		.replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+/g, '[redacted]')
		.replace(/("?(?:password|secret|token|api[_-]?key)"?\s*[:=]\s*"?)([^\s"',}]{4,})/gi, '$1[redacted]')
}

/** One-line shortening that says it shortened, for a preview column. */
export function clip(text: string, max: number): string {
	const t = text.length > max ? text.slice(0, max) + `… (+${text.length - max} chars)` : text
	return redact(t)
}

/** `{"limit":20,"folder":"INBOX"}` as the one line a terminal would show. */
function args(input: unknown): string {
	if (input === null || input === undefined) return ''
	let s: string
	try { s = typeof input === 'string' ? input : JSON.stringify(input) ?? '' } catch { s = String(input) }
	return clip(s.replace(/\s*\n\s*/g, ' '), MAX_PREVIEW)
}

/** The text of a tool result, whatever shape the CLI wrapped it in. */
function resultText(content: unknown): string {
	if (typeof content === 'string') return content
	if (Array.isArray(content)) {
		return content.map((c) => (c && typeof c === 'object' && typeof (c as { text?: unknown }).text === 'string'
			? (c as { text: string }).text
			: '')).filter(Boolean).join('\n')
	}
	return content === null || content === undefined ? '' : args(content)
}

const secs = (ms: unknown): string => {
	const v = Number(ms)
	return Number.isFinite(v) && v > 0 ? `${(v / 1000).toFixed(1)}s` : ''
}

export interface ParsedStream { steps: NewStep[], answer: string | null, ended: boolean }

/**
 * The CLI's stream-json lines as steps of a run.
 *
 * Text and thinking come from the partial-message deltas only (the runner asks
 * for them), and never from the `assistant` message that repeats them, so the
 * same sentence is never stored twice. Tool calls do come from the `assistant`
 * message: a delta carries partial JSON, which is no use to anybody.
 *
 * Consecutive deltas are joined into one step, so a batch of forty of them is
 * one row rather than forty.
 */
export function parseStream(lines: string[]): ParsedStream {
	const steps: NewStep[] = []
	let answer: string | null = null
	let ended = false
	// Deltas arrive a few characters at a time: join them, and start another
	// step rather than letting one row grow without end. The panel reads
	// consecutive steps of the same kind as one piece of output, so a split is
	// invisible. Redaction runs once at the end, over whole sentences.
	const flow = (kind: 'text' | 'think', text: string) => {
		if (!text) return
		const last = steps[steps.length - 1]
		if (last && last.kind === kind && last.text.length + text.length <= MAX_SAY) last.text += text
		else steps.push({ kind, text: text.slice(0, MAX_SAY) })
	}

	for (const raw of lines) {
		const line = raw.trim()
		if (!line || line.length > MAX_LINE) continue
		let msg: Record<string, unknown>
		try { msg = JSON.parse(line) as Record<string, unknown> } catch { continue }
		if (!msg || typeof msg !== 'object') continue

		switch (msg.type) {
			case 'system': {
				if (msg.subtype !== 'init') break
				const model = typeof msg.model === 'string' ? msg.model : ''
				steps.push({ kind: 'start', name: model || null, text: model ? `started on ${model}` : 'started' })
				break
			}
			case 'stream_event': {
				const ev = (msg.event ?? {}) as { type?: string, delta?: { type?: string, text?: string, thinking?: string } }
				const d = ev.delta
				if (ev.type !== 'content_block_delta' || !d) break
				if (d.type === 'text_delta' && typeof d.text === 'string') flow('text', d.text)
				else if (d.type === 'thinking_delta' && typeof d.thinking === 'string') flow('think', d.thinking)
				break
			}
			case 'assistant': {
				const content = ((msg.message ?? {}) as { content?: unknown }).content
				if (!Array.isArray(content)) break
				for (const block of content) {
					const b = (block ?? {}) as { type?: string, name?: string, input?: unknown }
					if (b.type !== 'tool_use') continue
					steps.push({ kind: 'tool', name: clip(String(b.name ?? 'tool'), 96), text: args(b.input) })
				}
				break
			}
			case 'user': {
				const content = ((msg.message ?? {}) as { content?: unknown }).content
				if (!Array.isArray(content)) break
				for (const block of content) {
					const b = (block ?? {}) as { type?: string, content?: unknown, is_error?: boolean }
					if (b.type !== 'tool_result') continue
					steps.push({ kind: 'result', text: clip(resultText(b.content).replace(/\s*\n\s*/g, ' ').trim(), MAX_PREVIEW), ok: b.is_error !== true })
				}
				break
			}
			case 'result': {
				ended = true
				const ok = msg.is_error !== true && msg.subtype === 'success'
				const text = typeof msg.result === 'string' ? msg.result.trim() : ''
				if (ok && text) answer = text
				const how = secs(msg.duration_ms)
				steps.push({
					kind: 'end',
					ok,
					text: ok
						? `done${how ? ` in ${how}` : ''}`
						: `failed${how ? ` after ${how}` : ''}${typeof msg.subtype === 'string' && msg.subtype !== 'success' ? ` (${msg.subtype})` : ''}`,
				})
				break
			}
		}
	}
	for (const s of steps) if (s.kind === 'text' || s.kind === 'think') s.text = redact(s.text)
	return { steps, answer, ended }
}

/** Splits an ndjson body, refusing one that is too big to be a batch of steps. */
export function streamLines(body: string): string[] {
	if (body.length > MAX_BODY) throw new AgentError('invalid_input', `body: at most ${MAX_BODY} bytes of stream-json per call`)
	const lines = body.split('\n').filter((l) => l.trim())
	if (lines.length > MAX_LINES) throw new AgentError('invalid_input', `body: at most ${MAX_LINES} lines per call`)
	return lines
}

/** A run id from the runner, kept to what the column can hold and to safe characters. */
export function runId(v: string | null): string {
	const run = (v ?? '').trim().replace(/[^\w.:-]/g, '')
	if (!run) throw new AgentError('invalid_input', 'run: the id of the run these lines belong to')
	return run.slice(0, 64)
}

/** Rows per INSERT. SQLite takes 999 bound values at a time, and a row is 8. */
const CHUNK = 100

/** Appends steps, oldest first, and drops the chatter that has scrolled away. */
export async function append(db: Db, agent: string, owner: string, run: string, steps: NewStep[]): Promise<number> {
	if (!steps.length) return 0
	const at = nowSec()
	// One statement per chunk, not per step: a batch of forty deltas is one
	// round trip, which is the point of batching them in the first place.
	for (let i = 0; i < steps.length; i += CHUNK) {
		const chunk = steps.slice(i, i + CHUNK)
		const params: unknown[] = []
		const rows = chunk.map((s) => {
			params.push(agent, owner, run, s.kind, s.name ?? null, s.text, s.ok === null || s.ok === undefined ? null : s.ok ? 1 : 0, at)
			return `(${Array.from({ length: 8 }, (_, k) => `$${params.length - 7 + k}`).join(', ')})`
		})
		await db.q(`INSERT INTO ${T(db)} (agent_uid, owner_uid, run, kind, name, body, ok, created_at) VALUES ${rows.join(', ')}`, params)
	}
	// Ids are handed out in one sequence for every agent, so this over-keeps
	// when two agents talk at once. That is the safe way to be wrong.
	const [top] = await db.q<{ top: number | string | null }>(`SELECT MAX(id) AS top FROM ${T(db)} WHERE agent_uid = $1`, [agent])
	const cut = num(top?.top) - TRACE_KEEP
	if (cut > 0) await db.q(`DELETE FROM ${T(db)} WHERE agent_uid = $1 AND id <= $2`, [agent, cut])
	return steps.length
}

/** Has this run already been closed? Keeps a retried POST from answering twice. */
export async function runEnded(db: Db, agent: string, run: string): Promise<boolean> {
	const rows = await db.q(`SELECT id FROM ${T(db)} WHERE agent_uid = $1 AND run = $2 AND kind = 'end' LIMIT 1`, [agent, run])
	return rows.length > 0
}

/**
 * Steps the panel has not seen. `after = 0` is a panel that just opened: it
 * gets the tail rather than every run ever, so opening it is one small read.
 */
export async function since(db: Db, agent: string, after: number, limit = TRACE_PAGE): Promise<TraceEvent[]> {
	if (after > 0) {
		const rows = await db.q<TraceRow>(`SELECT * FROM ${T(db)} WHERE agent_uid = $1 AND id > $2 ORDER BY id LIMIT $3`, [agent, after, limit])
		return rows.map(event)
	}
	const rows = await db.q<TraceRow>(`SELECT * FROM ${T(db)} WHERE agent_uid = $1 ORDER BY id DESC LIMIT $2`, [agent, limit])
	return rows.reverse().map(event)
}
