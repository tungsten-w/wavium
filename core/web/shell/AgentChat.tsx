// SPDX-FileCopyrightText: 2026 Wavium contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// The thread with one of your own agents, inside the assistant panel (V4-39),
// and what it is doing while it answers (V4-40): the run its runner forwards
// is printed here like a terminal -- output as it arrives, what it was
// thinking, every tool call and what came back.
//
// No AI provider of yours is involved and there is no stream to hold open, so
// the panel polls (faster while a run is open). Logic and API in chatModel.ts.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button, Spinner, TextArea } from '@atrium/ui'
import {
	type ChatMessage, chatApi, lastId, lastSeq, LIVE_POLL_MS, liveRun, merge, mergeTrace, POLL_MS, runs,
	type TalkableAgent, timeline, traceLabel, type TraceEvent, type TraceLine, type TraceRun, waitingLine,
} from './chatModel'

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** How much of the log can be unread before an arriving line stops pulling it down. */
const NEAR_BOTTOM = 40

const when = (at: number) => new Date(at * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

/** One printed line. The mark in front is what a terminal would put there. */
function Line({ line }: { line: TraceLine }) {
	if (line.kind === 'tool') return <div className="agentrun__line agentrun__line--tool">→ {traceLabel(line)}</div>
	if (line.kind === 'think') return <div className="agentrun__line agentrun__line--think">{line.text}</div>
	if (line.kind === 'start') return <div className="agentrun__line agentrun__line--meta">● {line.text}</div>
	// What came back, and how the run ended: the same line, told the same way.
	if (line.kind === 'result' || line.kind === 'end') {
		const bad = line.ok === false
		return <div className={`agentrun__line agentrun__line--${line.kind === 'end' ? 'meta' : 'result'}${bad ? ' agentrun__line--bad' : ''}`}>
			{bad ? '✗' : '✓'} {line.text || (bad ? 'failed' : 'done')}
		</div>
	}
	return <div className="agentrun__line">{line.text}</div>
}

/**
 * One run, collapsible. A run still going is open: it is what the owner is
 * waiting for. A finished one folds back into its one-line summary, unless
 * they opened it themselves.
 */
function Run({ run, open, onToggle }: { run: TraceRun, open: boolean, onToggle: (open: boolean) => void }) {
	const live = run.endedAt === null
	const tools = run.tools === 1 ? '1 tool call' : `${run.tools} tool calls`
	return (
		<details className={`agentrun${live ? ' agentrun--live' : ''}`} open={open}
			onToggle={(e) => onToggle((e.currentTarget as HTMLDetailsElement).open)}>
			<summary className="agentrun__head">
				<span className="agentrun__what">{live ? 'Working…' : run.ok === false ? 'Run failed' : 'Ran'}</span>
				<span className="at-muted"> {run.tools > 0 ? `· ${tools} ` : ''}· {when(run.at)}</span>
			</summary>
			<div className="agentrun__log">
				{run.lines.length === 0
					? <div className="agentrun__line agentrun__line--meta">● starting…</div>
					: run.lines.map((l) => <Line key={l.seq} line={l} />)}
			</div>
		</details>
	)
}

export function AgentChat({ agent }: { agent: TalkableAgent }) {
	const [msgs, setMsgs] = useState<ChatMessage[] | null>(null)
	const [trace, setTrace] = useState<TraceEvent[]>([])
	const [paused, setPaused] = useState(agent.paused)
	const [draft, setDraft] = useState('')
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const [opened, setOpened] = useState<Record<string, boolean>>({})
	const log = useRef<HTMLDivElement | null>(null)
	const end = useRef<HTMLDivElement | null>(null)
	const have = useRef<ChatMessage[]>([])
	const seen = useRef(0)
	// Which agent the answers coming back belong to. A read started before the
	// panel was pointed at another agent must not land in that one's thread.
	const gen = useRef(0)
	// Following the log only as long as the owner is at the bottom of it: a line
	// arriving while they read further up must not yank them away.
	const following = useRef(true)

	const refresh = useCallback(async (reset: boolean) => {
		const mine = gen.current
		try {
			const r = await chatApi.thread(agent.uid, reset ? 0 : lastId(have.current), reset ? 0 : seen.current)
			if (mine !== gen.current) return
			setPaused(r.agent.paused)
			have.current = reset ? r.messages : merge(have.current, r.messages)
			setMsgs(have.current)
			// An instance that predates V4-40 sends no trace at all, and a panel
			// talking to one must behave exactly as it did then.
			const fresh = r.trace ?? []
			setTrace((old) => {
				const next = reset ? fresh : mergeTrace(old, fresh)
				seen.current = lastSeq(next)
				return next
			})
			setError(null)
		} catch (e) {
			if (mine === gen.current) setError(errText(e))
		}
	}, [agent.uid])

	const list = useMemo(() => runs(trace), [trace])
	const live = liveRun(list) !== null
	// Re-read on a timer: an agent running outside Wavium has no way to push.
	// While a run is open there is something to see, so look more often.
	useEffect(() => {
		const t = setInterval(() => void refresh(false), live ? LIVE_POLL_MS : POLL_MS)
		return () => clearInterval(t)
	}, [refresh, live])
	useEffect(() => {
		gen.current += 1
		have.current = []
		seen.current = 0
		following.current = true
		setMsgs(null)
		setTrace([])
		setOpened({})
		void refresh(true)
	}, [refresh])

	useEffect(() => { if (following.current) end.current?.scrollIntoView?.({ block: 'end' }) }, [msgs, trace])

	const send = async () => {
		const text = draft.trim()
		if (!text || busy) return
		setBusy(true)
		try {
			const r = await chatApi.send(agent.uid, text)
			have.current = merge(have.current, [r.message])
			setMsgs(have.current)
			following.current = true
			setDraft('')
			setError(null)
		} catch (e) {
			setError(errText(e))
		} finally {
			setBusy(false)
		}
	}

	const items = useMemo(() => (msgs ? timeline(msgs, list) : []), [msgs, list])
	const waiting = msgs ? waitingLine(msgs, { name: agent.name, paused, live }) : null
	const newest = list[list.length - 1]?.run

	return (
		<>
			<div className="assistant__log" ref={log} onScroll={() => {
				const el = log.current
				if (el) following.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM
			}}>
				{!msgs ? <div className="settings-center"><Spinner /></div>
					: items.length === 0
						? <p className="at-muted">
							Write to {agent.name} like you would to a colleague: a task, a question, something to check.
							It reads its messages when it next checks in, does the work on its own, and answers here.
							You see what it does while it works.
						</p>
						: items.map((item) => (item.kind === 'run'
							? <Run key={`run-${item.run.run}`} run={item.run}
								open={opened[item.run.run] ?? (item.run.endedAt === null || item.run.run === newest)}
								onToggle={(open) => setOpened((o) => (o[item.run.run] === open ? o : { ...o, [item.run.run]: open }))} />
							: <div key={`msg-${item.msg.id}`} className={`assistant__msg assistant__msg--${item.msg.from === 'you' ? 'user' : 'ai'}`}>
								{item.msg.from === 'agent' ? <div className="assistant__text">{item.msg.text}</div> : item.msg.text}
							</div>))}
				{waiting && <p className="assistant__waiting at-muted">{waiting}</p>}
				{error && <div className="assistant__error" role="alert">{error}</div>}
				<div ref={end} />
			</div>
			<form className="assistant__form" onSubmit={(e) => { e.preventDefault(); void send() }}>
				<TextArea variant="chat" label={`Message to ${agent.name}`} placeholder={`Message to ${agent.name}…`} value={draft} onChange={(e) => setDraft(e.target.value)}
					onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send() } }} />
				<Button type="submit" icon="send" busy={busy} disabled={busy || !draft.trim()}>Send</Button>
			</form>
		</>
	)
}
