// SPDX-FileCopyrightText: 2026 Wavium contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Talking to one of your own agents from the assistant panel (V4-39), and
// watching it work (V4-40). Server: server/agent/chat.
//
// Unlike the built-in assistant there is no AI provider here and no stream to
// hold open: the message waits in a thread until the agent picks it up on its
// own machine. The panel polls, because an agent that runs outside Wavium
// cannot push. What its runner forwards while it runs -- output, thinking, each
// tool call and its result -- comes back on the same poll as a trace, which
// this module folds into runs the panel prints like a terminal.
import { HttpError, request } from '@atrium/sdk'

export interface TalkableAgent { uid: string, name: string, paused: boolean, waiting: number, lastAt: number }
export interface ChatMessage { id: number, from: 'you' | 'agent', text: string, at: number, taken: boolean }

/** A step of a run, as server/agent/chat/trace.ts stored it. */
export type TraceKind = 'start' | 'think' | 'text' | 'tool' | 'result' | 'end'
export interface TraceEvent { seq: number, run: string, kind: TraceKind, name: string | null, text: string, ok: boolean | null, at: number }

/** One printed line of the transcript: consecutive output is joined into one. */
export interface TraceLine { seq: number, kind: TraceKind, name: string | null, text: string, ok: boolean | null }
/** One run of the agent, from its first line to its result. */
export interface TraceRun { run: string, lines: TraceLine[], at: number, lastAt: number, endedAt: number | null, ok: boolean | null, tools: number }

/** How often the thread is re-read while the panel shows it. */
export const POLL_MS = 4000
/** How often while a run is open: there is something to watch. */
export const LIVE_POLL_MS = 1500
/**
 * A run with no result is the agent working -- until this long without a line.
 * Past that its runner died or lost the network, and the panel must stop
 * waiting for a result that is not coming (the runner's own budget is 900s).
 */
export const STALE_RUN_S = 1200
/** Where the panel remembers who you were talking to. */
export const WHO_KEY = 'atrium-assistant-who'
/** Settings > AI asks the shell to open the panel on an agent with this event. */
export const OPEN_EVENT = 'atrium:talk-to-agent'

/**
 * The agent layer answers {error: {code, message}}. The SDK's generic reader
 * looks for a string in `error` and finds an object, so an unwrapped failure
 * reaches the panel as "[object Object]". Take the message out here, like
 * Settings > AI does with the same shape.
 */
async function chat<T>(path: string, opts: { method?: string, body?: unknown } = {}): Promise<T> {
	try {
		return await request<T>(path, { ...opts, headers: { 'OCS-APIRequest': 'true' } })
	} catch (e) {
		if (e instanceof HttpError) {
			const msg = (e.body as { error?: { message?: string } } | null)?.error?.message
			throw new Error(msg ?? `HTTP ${e.status}`)
		}
		throw e
	}
}

export interface ThreadRead { agent: { uid: string, name: string, paused: boolean }, messages: ChatMessage[], trace: TraceEvent[] }

export const chatApi = {
	agents: () => chat<{ agents: TalkableAgent[] }>('/agent/v1/chat'),
	// One request carries both what was said and what is being done.
	thread: (uid: string, after = 0, trace = 0) => chat<ThreadRead>(
		`/agent/v1/chat/${encodeURIComponent(uid)}?after=${Math.max(after, 0)}&trace=${Math.max(trace, 0)}`),
	send: (uid: string, text: string) => chat<{ message: ChatMessage }>(`/agent/v1/chat/${encodeURIComponent(uid)}`, { method: 'POST', body: { text } }),
}

/**
 * Adds what came back without ever showing a row twice, and keeps the order.
 * Messages and trace steps are polled the same way, by their own key, so they
 * are merged by the same code.
 */
function addTo<T>(have: T[], fresh: T[], key: (row: T) => number): T[] {
	if (!fresh.length) return have
	const by = new Map(have.map((r) => [key(r), r]))
	for (const r of fresh) by.set(key(r), r)
	return [...by.values()].sort((a, b) => key(a) - key(b))
}

/** The key to ask for next, so polling only carries what is new. */
const top = <T>(rows: T[], key: (row: T) => number): number => rows.reduce((max, r) => Math.max(max, key(r)), 0)

const id = (m: ChatMessage) => m.id
const seq = (e: TraceEvent) => e.seq

export const merge = (have: ChatMessage[], fresh: ChatMessage[]): ChatMessage[] => addTo(have, fresh, id)
export const mergeTrace = (have: TraceEvent[], fresh: TraceEvent[]): TraceEvent[] => addTo(have, fresh, seq)
export const lastId = (msgs: ChatMessage[]): number => top(msgs, id)
export const lastSeq = (trace: TraceEvent[]): number => top(trace, seq)

/**
 * The steps as runs, in the order they happened. Output arrives a few
 * characters at a time and is stored in pieces, so consecutive pieces of the
 * same kind become one line: the transcript reads as text, not as confetti.
 */
export function runs(trace: TraceEvent[]): TraceRun[] {
	const out: TraceRun[] = []
	const by = new Map<string, TraceRun>()
	for (const e of [...trace].sort((a, b) => a.seq - b.seq)) {
		let run = by.get(e.run)
		if (!run) {
			run = { run: e.run, lines: [], at: e.at, lastAt: e.at, endedAt: null, ok: null, tools: 0 }
			by.set(e.run, run)
			out.push(run)
		}
		const last = run.lines[run.lines.length - 1]
		if ((e.kind === 'text' || e.kind === 'think') && last && last.kind === e.kind) last.text += e.text
		else run.lines.push({ seq: e.seq, kind: e.kind, name: e.name, text: e.text, ok: e.ok })
		run.lastAt = e.at
		if (e.kind === 'tool') run.tools += 1
		if (e.kind === 'end') { run.endedAt = e.at; run.ok = e.ok }
	}
	return out
}

/**
 * Is the agent working right now? A run with no result yet is one that is,
 * unless nothing has come from it for a long time: then nothing is coming.
 */
export function liveRun(list: TraceRun[], now = Math.floor(Date.now() / 1000)): TraceRun | null {
	return list.find((r) => r.endedAt === null && now - r.lastAt < STALE_RUN_S) ?? null
}

export type TimelineItem = { kind: 'msg', msg: ChatMessage } | { kind: 'run', run: TraceRun }

/**
 * Messages and runs in one column. A run sits between the message that started
 * it and the answer it produced; when both land in the same second, what the
 * owner said comes first, then the run, then the answer.
 */
export function timeline(msgs: ChatMessage[], list: TraceRun[]): TimelineItem[] {
	const rank = (i: TimelineItem) => (i.kind === 'run' ? 1 : i.msg.from === 'you' ? 0 : 2)
	const at = (i: TimelineItem) => (i.kind === 'run' ? i.run.at : i.msg.at)
	const items: TimelineItem[] = [
		...msgs.map((msg) => ({ kind: 'msg', msg }) as TimelineItem),
		...list.map((run) => ({ kind: 'run', run }) as TimelineItem),
	]
	return items
		.map((item, i) => ({ item, i }))
		.sort((a, b) => at(a.item) - at(b.item) || rank(a.item) - rank(b.item) || a.i - b.i)
		.map((x) => x.item)
}

/** `mail_message_list` as a terminal would print the call, arguments included. */
export const traceLabel = (line: TraceLine): string => [line.name, line.text].filter(Boolean).join(' ')

/**
 * What to say under the thread. An agent outside Wavium answers in its own
 * time, so the honest thing is to say where the message is, not to pretend
 * someone is typing.
 */
export function waitingLine(msgs: ChatMessage[], agent: { name: string, paused: boolean, live?: boolean }): string | null {
	// A run on screen says where the message is better than any sentence.
	if (agent.live) return null
	const last = msgs[msgs.length - 1]
	if (!last || last.from === 'agent') return null
	if (agent.paused) return `${agent.name} is paused, so it will not read this until you resume it (Settings > Agents).`
	return last.taken
		? `${agent.name} has your message and is working on it. Its answer appears here.`
		: `Waiting for ${agent.name} to pick this up. It checks in regularly.`
}

/** Remembers who the panel was last showing; "assistant" is the built-in one. */
export function readWho(): string {
	try { return localStorage.getItem(WHO_KEY) ?? 'assistant' } catch { return 'assistant' }
}

export function saveWho(who: string): void {
	try { localStorage.setItem(WHO_KEY, who) } catch { /* not remembered */ }
}

/** Open the assistant panel on one agent, from anywhere in the shell. */
export function talkTo(uid: string): void {
	saveWho(uid)
	window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { uid } }))
}
