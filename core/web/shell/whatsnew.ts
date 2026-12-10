// SPDX-FileCopyrightText: 2026 Atrium contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// What every released version brought, in the words of someone using Wavium
// rather than building it. The header badge shows CURRENT and links to the page
// that lists these (Settings > What's new).
//
// One release here per `## vX` heading in CHANGELOG.md, newest first:
// whatsnew.test.ts fails if the two drift apart, so a new version cannot ship
// with the badge still naming the old one. The changelog keeps the long,
// technical account; this is the short one.

export interface Release {
	/** Tag name, exactly as in CHANGELOG.md and in git: "v4.1". */
	version: string
	/** Release day, ISO (YYYY-MM-DD). */
	date: string
	/** One line: what this version is about. */
	headline: string
	/** What changed, one plain sentence each. */
	items: string[]
}

export const RELEASES: Release[] = [
	{
		version: 'v4.9',
		date: '2026-12-09',
		headline: 'Chaos, a third kind of animation.',
		items: [
			'Settings > Appearance > Animations has Chaos next to Lively and Calm: confetti and a shake on every press, an emoji out of the field for every key, wiggling buttons and a little pop. Off by default, per device.',
			'A "Calm down" button in the corner turns it off in one click, and none of it runs when your system asks for reduced motion.',
			'Fixed: HTML mails could be unreadable in some themes. They now open on a white sheet with dark text, whatever the theme.',
			'A calmer look: no more glows, floating or pulsing decorations, labels in normal case, real icons instead of ✓ and ✗.',
		],
	},
	{
		version: 'v4.8',
		date: '2026-12-07',
		headline: 'Coming back to Mail is instant.',
		items: [
			'Switching to another app and back no longer reloads Mail from nothing: the list you left shows at once and refreshes behind the scenes, and so does a folder you already opened. Kept in memory only -- a reload or logging out forgets it.',
		],
	},
	{
		version: 'v4.7',
		date: '2026-12-02',
		headline: 'Every page opens faster.',
		items: [
			'Opening Wavium or one of its apps no longer waits to know who you are before loading the rest: everything is asked at once, about a quarter of a second less on each page load.',
		],
	},
	{
		version: 'v4.6',
		date: '2026-12-01',
		headline: 'The box you write in looks like one.',
		items: [
			'The message box in the assistant panel, and when talking to your own agents, is a rounded box one line tall that grows with what you write -- not a form field with a label hanging over your text and a resize handle.',
			'Fixed: where your browser filled in a saved password, it painted its own colours over the field. Those fields now look like the rest of the page.',
			'A text box is the height it says it is: a two-line field is no longer stretched to five.',
			'In every text field: the cursor takes your accent colour, and hint text is readable instead of half-faded.',
		],
	},
	{
		version: 'v4.5',
		date: '2026-12-01',
		headline: 'A ✅ for the mail you have dealt with.',
		items: [
			'Press the tick on a message, in the list or while reading it, and it carries a ✅: "dealt with, nothing left to do".',
			'It is one of Mail\'s own tags, stored as an IMAP keyword, so the same tick shows on your phone and in any other mail client -- and it is there on every account without you creating it.',
			'Your agents can tick mail off as well, and ask for what is left to do. Sorting says what a mail is; only you or your agent can say it is dealt with.',
			'You can watch an agent work: the assistant panel shows a run as it happens -- the text as it arrives, every tool it reaches for, and how long it took -- instead of only its final answer.',
		],
	},
	{
		version: 'v4.4',
		date: '2026-11-25',
		headline: 'Your own agents get a chat window.',
		items: [
			'Talk to your own agents from Wavium: pick one in the assistant panel, write to it like to a colleague, and its answer comes back in the same thread.',
			'Settings > AI lists the agents you can talk to. They bring their own AI, so this works even with no provider configured.',
			'The panel says where your message is -- waiting to be picked up, being worked on, or not read because the agent is paused -- instead of inventing a typing indicator.',
			'An agent that fails or takes too long says so in the thread, instead of leaving you waiting.',
		],
	},
	{
		version: 'v4.3',
		date: '2026-11-25',
		headline: 'Mail sorting comes alive: a Run now button, and tags you can actually see.',
		items: [
			'Mail: "Run now", next to the Classification switch, sorts your mail straight away instead of waiting up to five minutes -- and says how many it did, or why it did none.',
			'Fixed: tags were painted white on white. 668 of 676 tagged mails showed a chip you could not see. Every tag has a colour now, the ones already stored included.',
			'Agents can tag your mail, not just star it -- which is what sorting it actually needs.',
			'Fixed: classification could never reach the AI. 3401 mails had been waiting on an error on every single one.',
			'Classification turns itself on when you add an AI provider, instead of staying off behind a switch you never saw.',
			'You choose which folders get classified. Before, only Inbox and Spam were ever looked at.',
			'A category for school and university, and the four labels no mail could ever carry are gone.',
			'Fixed: the twice-daily mail brief died silently under cron and left the old one in place.',
		],
	},
	{
		version: 'v4.2',
		date: '2026-11-23',
		headline: 'Mail: your messages show up, and the filters tell you what they are doing.',
		items: [
			'Fixed: a mail account you had just connected looked empty -- "This folder is empty" with the Curated filter, while All showed everything.',
			'A filter that hides every message now says which filter is on, and offers "See all mail".',
			'The filter you pick is remembered, so Mail opens where you left it.',
			'Fixed: Favorites was always empty on Orange, Free, SFR, iCloud and most mail servers. It now lists everything you starred, wherever it is.',
			'Fixed: adding a mail account failed with a bare "HTTP 400". It now says which server refused and why -- and app passwords work with the spaces providers print them with.',
		],
	},
	{
		version: 'v4.1',
		date: '2026-11-23',
		headline: 'The version is now written next to the logo, and a round of fixes.',
		items: [
			'The version sits next to the logo in the header. Click it to read this page.',
			'Fixed: Notes lost letters while you typed -- "Courses" came back as "Couses". What you type is what is saved now.',
			'Fixed: on a new account, changing the accent colour failed with "Internal server error" -- and so did choosing a wallpaper afterwards.',
			'Fixed: a fresh install logged an error on every classic page, for a file the image did not carry.',
			'The screens you see on a brand-new account -- empty lists, "connect your mail" -- are now opened by the tests, on a computer and on a phone.',
		],
	},
	{
		version: 'v4',
		date: '2026-11-20',
		headline: 'Your phone\'s texts, and mail that explains itself.',
		items: [
			'Messages: link your Android phone with a QR code and read, search and answer SMS and RCS from Wavium. Every text is kept here, even the ones deleted on the phone.',
			'Mail says why a mail was put where it was, in plain words, and "Wrong?" moves it and teaches the sorting.',
			'Agents: a Test button for the doorbell, each token shows when and from where it was last used, and quiet hours keep the night silent.',
			'More motion: pages slide, the light/dark switch grows from your click, buttons ripple. All of it off with Calm.',
			'A security check fixed a note preview that could run a script, and tightened what the web server hands out.',
			'Installing works on a Raspberry Pi or any ARM machine, and on a home network with no public name.',
		],
	},
	{
		version: 'v3',
		date: '2026-11-14',
		headline: 'A public demo anyone can try.',
		items: [
			'Demo mode: shared accounts with fake data, a banner saying when it resets, and a link to send feedback.',
			'Everything a stranger should not touch is locked: passwords, accounts, mail servers, share links, AI keys.',
			'The dev stack can be published on a VPN address behind a reverse proxy.',
		],
	},
	{
		version: 'v2.1',
		date: '2026-11-14',
		headline: 'Leaving Google, in a few clicks.',
		items: [
			'Known mail providers fill in their own servers, and Gmail can use Sign in with Google.',
			'Settings > Move from Google brings over Gmail, Calendar, Contacts and Drive.',
			'Settings > Tutorial: an illustrated nine-step tour.',
			'The logo is drawn in the page, so it can never show up broken.',
			'One command installs Wavium on a server.',
		],
	},
	{
		version: 'v2',
		date: '2026-11-14',
		headline: 'Wavium gets its name, and the apps grow up.',
		items: [
			'Mail: tags, rich text, undo delete, conversations, snooze.',
			'Calendar: invitations and answers, subscriptions, appointment pages.',
			'Tasks: repeating tasks, manual order, shared lists.',
			'Agents: several per account, an activity page, and a custom connector for claude.ai.',
			'A generic install with automatic HTTPS, backup and restore.',
		],
	},
	{
		version: 'v1',
		date: '2026-11-13',
		headline: 'The first Wavium: a hub built for agents.',
		items: [
			'A new interface served by Bun, and an agent layer with permissions, approvals and events.',
			'The AI provider is yours to choose (Anthropic, OpenAI, Mistral, Ollama, ...), with budgets and a model per task.',
			'Mail organiser: sorting, a morning digest, reply drafts that are never sent on their own, rules in plain language, scam warnings, assisted unsubscribe.',
			'Mail is never deleted: Wavium keeps its own copy.',
		],
	},
]

/** The version this build is: what the header badge shows. */
export const CURRENT = RELEASES[0].version

/** Release for a version name, or undefined. */
export const releaseOf = (version: string): Release | undefined => RELEASES.find((r) => r.version === version)
