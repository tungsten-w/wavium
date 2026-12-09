// SPDX-FileCopyrightText: 2026 Atrium contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Chaos (Settings > Appearance > Animations): every press throws confetti and
// shakes the page, every key pops an emoji out of the field, a pop is heard.
// The mess is the point, but it must never get in the way: the overlay takes no
// clicks, nothing runs with the system's reduce-motion, a "Calm down" button
// turns it off, and turning it off removes every listener and node. Hover
// wiggles are CSS (shell.css, html[data-motion='chaos']). Events inside frames
// (Mail's message bodies, classic pages) never reach these document listeners.

const MAX = 250
const COLORS = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff924c', '#f15bb5']
const EMOJI = ['✨', '🎉', '💥', '⭐', '🌈', '🔥', '💫', '🎊', '🦄', '🍕']

/** `life` is a deadline in ms, not a frame count: on a slow device (the Pi) frames are rare and confetti would linger. */
type Particle = { x: number, y: number, vx: number, vy: number, r: number, vr: number, life: number, c: string }

let off: (() => void) | null = null
const particles: Particle[] = []

/** Live confetti pieces (for tests: the cap must hold). */
export const chaosParticles = () => particles.length

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const editable = (t: EventTarget | null): t is HTMLElement => t instanceof HTMLElement && (t.isContentEditable || t instanceof HTMLTextAreaElement
	|| (t instanceof HTMLInputElement && /^(text|search|email|url|tel|password|number|)$/.test(t.type)))

/** Start (on = true) or stop Chaos. `calmDown` is what the corner button does (back to Lively). */
export function setChaos(on: boolean, calmDown: () => void) {
	if (!on || calm()) { off?.(); return }
	if (off) return

	let canvas: HTMLCanvasElement | null = null
	let frame = 0
	let audio: AudioContext | null = null

	function draw() {
		const now = performance.now()
		const ctx = canvas?.getContext('2d')
		if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height)
		for (let i = particles.length - 1; i >= 0; i--) {
			const p = particles[i]
			p.x += p.vx; p.y += p.vy; p.vy += 0.25; p.vx *= 0.99; p.r += p.vr
			if (now > p.life || p.y > innerHeight + 20) { particles.splice(i, 1); continue }
			if (!ctx) continue
			ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-4, -2, 8, 4); ctx.restore()
		}
		// The loop and the canvas only live while there is confetti in the air.
		if (particles.length) frame = requestAnimationFrame(draw)
		else { frame = 0; canvas?.remove(); canvas = null }
	}

	function pop() {
		try {
			audio ??= new AudioContext() // created on a press: browsers only allow sound after a gesture
			const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain()
			o.frequency.setValueAtTime(500 + Math.random() * 500, t)
			o.frequency.exponentialRampToValueAtTime(120, t + 0.09)
			g.gain.setValueAtTime(0.15, t)
			g.gain.exponentialRampToValueAtTime(0.001, t + 0.1)
			o.connect(g).connect(audio.destination)
			o.start(t); o.stop(t + 0.1)
		} catch { /* no WebAudio: silent chaos */ }
	}

	function onDown(e: PointerEvent) {
		if (calm() || (e.target as Element | null)?.closest?.('.chaos-off')) return
		if (!canvas) {
			canvas = document.createElement('canvas')
			canvas.className = 'chaos-canvas'
			canvas.setAttribute('aria-hidden', 'true')
			canvas.width = innerWidth; canvas.height = innerHeight
			document.body.append(canvas)
		}
		for (let i = 0; i < 40; i++) {
			const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 7
			particles.push({ x: e.clientX, y: e.clientY, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 4, r: a, vr: (Math.random() - 0.5) * 0.4, life: performance.now() + 1000 + Math.random() * 1000, c: COLORS[i % COLORS.length] })
		}
		if (particles.length > MAX) particles.splice(0, particles.length - MAX)
		if (!frame) frame = requestAnimationFrame(draw)
		// No shake in a text field: the caret and a selection being dragged stay put.
		const root = document.getElementById('atrium') ?? document.body
		if (!editable(e.target) && !root.classList.contains('chaos-shake')) {
			root.classList.add('chaos-shake')
			setTimeout(() => root.classList.remove('chaos-shake'), 300)
		}
		pop()
	}

	function onInput(e: Event) {
		if (calm() || !editable(e.target)) return
		const r = e.target.getBoundingClientRect()
		const s = document.createElement('span')
		s.className = 'chaos-emoji'
		s.setAttribute('aria-hidden', 'true')
		s.textContent = EMOJI[Math.floor(Math.random() * EMOJI.length)]
		s.style.left = `${r.left + Math.random() * r.width}px`
		s.style.top = `${r.top}px`
		document.body.append(s)
		s.addEventListener('animationend', () => s.remove(), { once: true })
		setTimeout(() => s.remove(), 1000)
	}

	const button = document.createElement('button')
	button.type = 'button'
	button.className = 'at-btn chaos-off'
	button.textContent = '🧘 Calm down'
	button.setAttribute('aria-label', 'Calm down: turn Chaos animations off')
	button.addEventListener('click', calmDown)
	document.body.append(button)

	document.addEventListener('pointerdown', onDown, { passive: true })
	document.addEventListener('input', onInput, true)
	off = () => {
		document.removeEventListener('pointerdown', onDown)
		document.removeEventListener('input', onInput, true)
		cancelAnimationFrame(frame)
		particles.length = 0
		canvas?.remove()
		button.remove()
		document.querySelectorAll('.chaos-emoji').forEach((n) => n.remove())
		void audio?.close().catch(() => {})
		off = null
	}
}
