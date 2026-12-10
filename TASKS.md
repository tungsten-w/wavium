# Tasks

From `PLAN.md` (section B). Claim a task before starting (rule A4):
`[~] (instance X, date)`. Legend: `[ ]` free, `[~]` in progress, `[x]` done
(branch ready, still to merge), `[✅]` done and nothing left to do (merged into
`main` and released), `[!]` blocked (see the report). `deps:` = wait for those
first. One branch per task: `night/<ID>`; one report: `reports/<ID>.md`.

## Phase 0: groundwork (one instance, first)

- [✅] P0-1 Git repository from the zip (`import atrium-main 2026-11-08`)
- [✅] P0-2 Remove personal data; `memory/` archived outside; `docs/lessons.md`
- [✅] P0-3 Dev stack in one command (`docker compose up`): Bun + PHP-FPM, PostgreSQL, Redis, GreenMail, demo data
- [✅] P0-4 `Makefile`: up, down, test, lint, build, reset
- [✅] P0-5 CI: GitHub Actions running `make lint test` (not run yet: no remote)
- [✅] P0-6 Agent files: CLAUDE.md, AGENTS.md, TASKS.md, reports/
- [✅] P0-7 Atrium README
- [✅] P0-8 Agent team: `.claude/agents/*.md`, `night.sh`, `docs/agents-journal.md` (one full cycle on P2-1; night.sh unattended run needs a token)

## Phase 1: clean up and secure

- [✅] P1-1 Docs up to date: deploy/README (Bun/FPM), ADR table, todo phase 3, Dockerfile duplicate comment — branch ready: night/P1-1
- [✅] P1-2 Chunked uploads (`server/php.ts`): no full body in RAM; test > 2 GB — branch ready: night/P1-2 (on top of P1-3)
- [✅] P1-3 Bun limits: `idleTimeout`, `ATRIUM_MAX_BODY` — deps: P1-2 (same file area) — branch ready: night/P1-3 (merge first)
- [✅] P1-4 Auth cache (`server/agent/auth.ts`): revoked token refused at once — branch ready: night/P1-4
- [✅] P1-5 Webhooks: block internal addresses unless `ATRIUM_WEBHOOK_ALLOW` — branch ready: night/P1-5
- [✅] P1-6 React tests: shell + Mail (list, open, send a draft), vitest + fake server — branch ready: night/P1-6
- [✅] P1-7 Playwright end-to-end: login, Mail, Calendar, Files not empty — branch ready: night/P1-7

## Phase 2: AI (after P0)

- [✅] P2-1 Provider layer `server/ai/`: Anthropic, OpenAI, Mistral, OpenAI-compatible, Ollama, mock — branch ready: night/P2-1 (review items all fixed; usage via AiRequest.onUsage)
- [✅] P2-2 Settings > AI: providers, encrypted keys, test connection — deps: P2-1 — branch ready: night/P2-2
- [✅] P2-3 Budgets and usage: daily/monthly caps, tokens and cost, pause on errors — deps: P2-1 — branch ready: night/P2-3
- [✅] P2-4 Mail triage on the provider layer (instead of tollgate), `mail-v2` kept — deps: P2-1, P2-3 — branch ready: night/P2-4
- [✅] P2-5 Model per task (small for triage, bigger for summaries/drafts) — deps: P2-1 — branch ready: night/P2-5
- [✅] P2-6 "Connect an agent" box: Claude Code, Claude Desktop, Cursor, Codex, REST — branch ready: night/P2-6
- [✅] P2-7 OAuth 2.1 for MCP (discovery, PKCE, consent screen) — branch ready: night/P2-7
- [✅] P2-8 Several agents per user, activity page — deps: P2-6 — branch ready: night/P2-8

## Phase 3: agent tools for every app (ADR 0009 order)

- [✅] P3-1 Daily Todo tools + `todo.*` events — branch ready: night/P3-1
- [✅] P3-2 Calendar + Tasks tools, discoverable delegated calendars, `calendar.*` / `task.*` events — branch ready: night/P3-2
- [✅] P3-3 Contacts tools (simple fields, no raw vCard) — branch ready: night/P3-3
- [✅] P3-4 Files tools (share = approval) — branch ready: night/P3-4
- [✅] P3-5 Notes, then Activity (read only) — branch ready: night/P3-5
- [✅] P3-6 Cross-app `search` tool — deps: P3-1..P3-5 — branch ready: night/P3-6
- [✅] P3-7 Undo an agent action from the activity log — branch ready: night/P3-7

## Phase 4: finish the React apps

- [~] (session A, 2026-11-13) P4-1 Mail: threads, contact autocomplete, HTML compose, tags, snooze, unified inbox, Sieve, undo delete
- [✅] P4-2 Calendar: appointments, attendees, subscriptions, old event URLs — branch ready: night/P4-2
- [✅] P4-3 Tasks: recurring, drag sort, sharing — branch ready: night/P4-3
- [~] (session B, 2026-11-13) P4-4 Files: versions, comments, tags, file requests, templates, external storage
- [~] (session B, 2026-11-13) P4-5 Dashboard: JS widgets, weather
- [~] (session B, 2026-11-13) P4-6 Last Vue settings pages: Availability, Flow, External storage, Passkeys

## Phase 5: mail organiser (after P2-1..P2-4)

- [✅] P5-1 Daily digest: what needs a reply or an action today — branch ready: night/P5-1 (on top of P2-4)
- [✅] P5-2 AI reply drafts through approval (nothing sent without a click) — branch ready: night/P5-2
- [✅] P5-3 Filing rules in natural language (AI proposes, human validates, applied without AI) — branch ready: night/P5-3 (on top of P5-2)
- [✅] P5-4 Scam detection: display name vs address domain — branch ready: night/P5-4 (heuristics; AI signal waits for P2-4)
- [✅] P5-5 Assisted newsletter unsubscribe (`List-Unsubscribe`, confirmation) — branch ready: night/P5-5 (on top of P5-3)
- [✅] P5-6 Built-in assistant panel (provider + MCP tools, same permissions) — branch ready: night/P5-6
- [✅] P5-7 Mail → tasks and calendar ("this mail has a meeting → create it?") — branch ready: night/P5-7 (on top of P5-5)

## Phase 6: installable by anyone

- [~] (session A, 2026-11-13) P6-1 Generic production compose (domain, Caddy with HTTPS, resources from .env)
- [~] (session B, 2026-11-13) P6-2 Images on GHCR (amd64 baseline + arm64), tagged
- [✅] P6-3 `make backup` / `make restore`, tested — branch ready: night/P6-3
- [~] (session B, 2026-11-13) P6-4 Install guide + migration from an existing Nextcloud

## Phase 7: v4

Order: V4-1 first (small, makes the demo better), then Messages (V4-2..V4-7,
ADR 0010, waits for the owner's go), the rest in any order.

- [✅] AUDIT-WEAKNESSES Weak points of Wavium, ranked -- report: reports/AUDIT-WEAKNESSES.md

### v3 leftovers

- [✅] V4-1 Demo polish: upload limit shown before uploading (Files, Mail attachments; IDEAS 3); the AI answers in the UI language (digest said "Aujourd'hui" on an English UI); Dashboard "Important mail" widget not empty on the demo — night/v4

### Messages: Google Messages in Wavium (ADR 0010) — done on night/v4 (Claude session, 2026-11-17)

- [✅] V4-2 Sidecar `services/gmessages/` (Go, libgm pinned): pair (QR + Google account), conversations, messages, send, events over WebSocket; fake mode for tests and the demo
- [✅] V4-3 Bun side: tables, sync from the sidecar, local copy kept forever, attachments in `Messages/`, encrypted pairing session — deps: V4-2
- [✅] V4-4 Messages app (React): Settings > Messages > Link my phone (QR), conversation list, thread, send SMS/RCS, images, search, "phone offline" banner — deps: V4-3
- [✅] V4-5 Agent tools and events `messages.*` (send = approval, one-time codes hidden from agents) — deps: V4-3
- [✅] V4-6 Contacts: phone number → name and avatar; Messages in the cross-app search and the morning digest ("2 SMS need a reply") — deps: V4-3
- [✅] V4-7 Demo: fake conversations for alice and bob, sidecar off — deps: V4-4

### Ideas picked from reports/IDEAS.md

- [✅] V4-8 Webhook test button in Settings > Agents (IDEAS 1) — night/v4
- [✅] V4-9 Agent tokens page: last use, IP, revoke in one click (IDEAS 2) — night/v4
- [✅] V4-10 "Why is this mail here?" with "wrong" button feeding the classifier (IDEAS 5) — night/v4
- [✅] V4-11 Quiet hours for agents, pings queued into the morning digest (IDEAS 8) — night/v4
- [✅] V4-12 `make test-e2e` in CI with screenshots per app (IDEAS 9) — night/v4

### Friends' feedback on v3 (2026-11-14)

- [✅] V4-13 Animations everywhere: pages fade up, rows and cards arrive one after another, press/hover feedback, logo writes itself in, done items strike through; Settings > Appearance > Animations (Lively / Calm, per device); system reduce-motion respected — branch ready: night/v4-feedback
- [✅] V4-14 Settings > Your data: where each kind of data is stored (host path and in-container path, Docker volume, database tables), sizes — branch ready: night/v4-feedback
- [✅] V4-15 "Is Wavium safe to install?" chart next to Nextcloud, Proton, Google, Microsoft 365, in Settings > Your data and the README — branch ready: night/v4-feedback
- [✅] V4-16 Mail status: "Where your mail goes" flow chart per address (important / everyday / hidden by Curated / spam / not sorted yet, then categories; click opens them) — branch ready: night/v4-feedback

### Daily use (goal 2026-11-20: "100 % operational")

- [✅] V4-17 Accounts and sorting for daily use: "Add a mail account" in Mail; username follows the address (unknown providers); editing keeps passwords and Google sign-in; classification starts as soon as an AI is added; filed mail shows at once in its folder — branch ready: night/V4-17
- [✅] V4-18 Rules for "all my accounts": one rule per account, folder matched by role or name; account shown per rule — branch ready: night/V4-18
- [✅] V4-19 Current Claude models (Haiku 5.5 for triage, Sonnet 5.5 for the rest): no temperature, no forced tool choice, thinking blocks sent back in tool loops — branch ready: night/V4-19
- [✅] V4-20 Fresh install with deploy/wavium/install.sh came up broken (umask 077 leaked into the build: code unreadable in the image); fixed and replayed on a fresh clone — branch ready: night/V4-20

### Version in the header, and a sweep for bugs (2026-11-23)

- [✅] V4-21 The version next to the logo in the header, linking to a page that says what each version brought (Settings > What's new), with the history of every version — branch ready: night/V4-21
- [✅] V4-22 Sweep for bugs a first-time user would hit: every app opened on desktop and phone, test suites green, what is found fixed with a test — branch ready: night/V4-21 (5 bugs fixed)

### Mail for daily use (2026-11-23)

- [✅] V4-23 Mail: the Curated filter showed an empty Inbox on a freshly connected account (the label list never ran the initial sync); a filter that hides everything now says so and offers "See all mail"; the filter is remembered; account setup shows the real reason the mail server refused instead of "HTTP 400" — also: Favorites was always empty without a \Flagged folder; report: reports/V4-23.md — branch ready: night/V4-23

### Mail: tags, classification and daily use (2026-11-23, audit `docs/audit-2026-11-23.md`)

- [✅] V4-25 The twice-daily mail brief was failing under cron (`claude` not on cron's PATH, rc=127) and nobody saw it, because `brief.md` kept the previous report: explicit PATH, binary checked before use, `brief.status` written on every pass — fixed outside the repo (`/home/oxygen/claude-mail/brief.sh`, not versioned); report: reports/V4-25.md
- [✅] V4-27 Category `etudes` in the classifier, and the dead labels removed (school, finance, calendar, unknown): the three category lists (questions.json, the agent tools, the Mail chips) now have a test that fails when they drift apart; question set bumped to mail-v3 — report: reports/V4-27.md
- [✅] V4-26 Classification turns itself on as soon as an instance AI provider is added, and never overrides a person who already used the switch (`triage_choice_made`); a non-admin now reads the state and the reason on the Mail status page — report: reports/V4-26.md
- [✅] V4-24 Tags an agent can set: spam/promo/important/urgent/etudes, read off the classification rather than stored twice; MCP tool `mail_message_tag` (a mail write, so the owner's mail grant governs it and the journal shows a sentence with an undo path), `tags` and a `tag` filter on the read tools, refused on a mail the owner classified by hand; the `claude-mail` agent definition updated to use it — deps: V4-26, V4-27 — report: reports/V4-24.md
- [✅] V4-28 Classify the folders the user picks, not only Inbox and Spam (per-account choice, Mail status > Folders; a folder chosen later is picked up as backlog); bounded catch-up of mail classified by an older questions version, costed before it runs and never over a human correction — report: reports/V4-28.md
- [ ] V4-29 Deterministic rules fired on mail arrival (no AI), `tag` action, per-domain exclusion list: replaces the external Python sorter; wanted alongside V4-37's "Run now" as a second button that files mail without an AI key (owner, 2026-11-25) — deps: V4-24
- [ ] V4-30 A human correction applies deterministically instead of being a prompt hint, and per domain as well as per address
- [ ] V4-31 `make up` on a half-finished dev install: a clear diagnosis instead of looping on `permission denied for table oc_migrations`; `make doctor` target
- [✅] V4-32 Agents read and filter tags (`mail_message_list`, `mail_message_get`) — done as part of V4-24 (the tags are derived from the classification, so reading them is the same query)
- [ ] V4-33 Per-account setting: publish the 5 tags as IMAP keywords so a phone sees them — deps: V4-24
- [✅] V4-34 Classification could never reach the AI: `ATRIUM_SERVER_URL` was `http://127.0.0.1:80` in the production stacks' shared environment block, where the cron service that runs the triage worker has nothing on port 80 (and `deploy/compose.yaml` declared none at all, falling back to a `web` service it does not have); both now name `app`, with a test holding the invariant for all three stacks — report: reports/V4-34.md
- [✅] V4-35 Every tag has a color, and what "self-hosted" covers: a tag Mail discovers as an IMAP keyword was inserted with the column default `#fff`, i.e. a white chip on a white background (668 of this instance's 676 tagged mails), and two of the five agent tags (`spam`, `promo`) had no CSS rule at all; `deploy/build.sh` also left its 478 MB `deploy/src` snapshot behind, which made `bun test server/` run every server test twice and fail V4-34's — report: reports/V4-35.md
- [✅] V4-39 Talk to your own agents from Wavium: `claude-mail` ran on the machine all day and could only be reached from a terminal. One thread per agent (`oc_atrium_agent_chat`), a "Talking to" picker in the assistant panel, a row per agent in Settings > AI, two base tools (`chat_poll`, `chat_say`) and a plain-text pair for a runner that only has `curl`. The agent asks rather than being pushed to: nothing new is exposed and no credential leaves the owner's machine (ADR 0011) -- report: reports/V4-39.md
- [✅] V4-40 Seeing what an agent is doing: talking to `claude-mail` in the panel showed only its final text, so a run that takes a minute looked like nothing happening. The runner forwards the CLI's `stream-json` lines as they come (no JSON parsing in `sh`), the server turns them into an append-only trace (`oc_atrium_agent_trace`) and derives the answer from the run's result, and the panel renders each run as a terminal transcript: output as it arrives, every tool call, truncated results, start and end with duration -- deps: V4-39 -- report: reports/V4-40.md
- [✅] V4-41 A ✅ tag for mail that is dealt with: a tag of Mail's own (IMAP keyword `$done`, so a phone sees it), created for every user on demand rather than by a migration; one press in the list or the reader; agents set and remove it through `mail_message_tag` and ask `mail_message_list` for what is left to do, without it ever being a claim about what the mail is -- report: reports/V4-41.md
- [✅] V4-43 Text fields that look like what they are: the assistant and agent-chat composer is a chat box (one line, grows with the text, placeholder instead of a floating label, no resize handle) instead of a 108px form field; a saved password no longer leaves the browser's own colours painted over a login field; `rows` is respected, and the caret, placeholder contrast and multi-line spacing come from the design system -- so every text zone in Wavium changes at once -- report: reports/V4-43.md
- [ ] V4-42 Filter the Mail list by ✅: hide what is dealt with, or show only it. The list's label filter is built on classification categories, so a keyword filter needs the message list to take one (the agent side already has `done: true|false`) -- deps: V4-41
- [ ] V4-38 Nothing catches an image tag that runs ahead of the changelog: `atrium:v4.3` was built and deployed while the newest declared release was still v4.2, so the header badge read v4.2 on it -- correctly. `whatsnew.test.ts` only compares `CHANGELOG.md` with `whatsnew.ts`, and both were equally stale (the same thing happened when `atrium:v4.2` was built to carry V4-24 through V4-34). Either the build refuses a tag with no matching `## vX` heading, or the deploy record names the release it ships
- [ ] V4-36 Creating a mail folder reports a failure on a server without `ACL`/`SPECIAL-USE`/`LIST-EXTENDED` (Orange): the `CREATE` goes through, a later step in `MailManager::createMailbox` raises `Horde_Imap_Client_Exception_ServerResponse`, and the forced `MailboxSync` at the end never runs -- so the folder is invisible until `SyncJob` comes round, up to an hour later. Name the failing call with a probe folder, keep the creation when the server already has the folder, and never skip the resync -- diagnosis: reports/V4-36.md
- [✅] V4-37 "Run now" on the Mail status page: the classification pipeline only ran from `TriageJob` every five minutes, so turning it on, adding a provider or choosing a folder looked like nothing had happened. One press clears a backoff pause (a person is not hammering), refuses while classification is off, and says what ran or why it did not -- report: reports/V4-37.md
- [✅] V4-44 Performance review of the whole code, measured on the dev stack (Pi): the Bun layer adds < 10 ms, the agent SQL is indexed, the background pollers idle at 0.3 % CPU; the one real cost found was the shell's boot waterfall -- `loadSession()` waited for `cloud/user` before its 4 other calls, one extra PHP round trip (~250 ms) on every page load; now all 5 go out together -- report: reports/V4-44.md
- [✅] V4-45 Mail repaints at once when you come back to it: the shell remounts an app on every switch and Mail re-ran accounts -> folders -> messages (three PHP round trips, one after the other); accounts, folders, each list's first page and the triage chips are now kept in memory and refreshed behind the scenes -- report: reports/V4-45.md
- [✅] V4-CHAOS Chaos animation mode (confetti, shake, emoji typing, wiggle, pops), v4.9 -- deps: V4-45 -- report: reports/V4-CHAOS.md
- [✅] MAIL-THEME-CONTRAST HTML mail unreadable in dark theme: white sheet for HTML mail, plain text follows the theme — report: reports/MAIL-THEME-CONTRAST.md
- [✅] UI-UNSLOP Unslop pass (polish) on the normal UI -- deps: V4-CHAOS, MAIL-THEME-CONTRAST -- report: reports/UI-UNSLOP.md
- [✅] AUDIT-FEATURES Inventory of every feature, each one tested -- report: reports/AUDIT-FEATURES.md
- [✅] AUDIT-KO-1 Mail: an HTML mail body is unreadable in the dark theme (light text in a white frame, contrast ~1.3:1), even the plain demo mails -- found by AUDIT-FEATURES, fixed by MAIL-THEME-CONTRAST
- [ ] AUDIT-KO-2 Mail: right after "Archive" from the list, the Archive view says "This folder is empty" for 90 s while the sidebar counts 1 (e2e mail.spec.ts:220) -- found by AUDIT-FEATURES
- [ ] AUDIT-KO-3 e2e mail.spec.ts:105 is flaky: it compares whole row texts, which differ by the relative time and by category chips that load after the list -- found by AUDIT-FEATURES
- [ ] AUDIT-KO-4 Mail list: a row button icon covers the first letter of the subject on every row (desktop 1280 px, light and dark) -- found by AUDIT-FEATURES
- [ ] AUDIT-KO-5 make test-e2e fails on the Pi: newcomer.spec.ts:50 exceeds its 90 s timeout (passes in 1.4 min with a longer one), and Chromium leaves a core dump in tests/e2e -- found by AUDIT-FEATURES
