# Agent-team journal

One entry per task (PLAN.md section D.4): task, agents used, round trips,
duration, what worked, what got stuck, agents created/changed/removed and why,
one idea for the next night. Newest last.

## 2026-11-13 — P2-1 AI provider layer (first full team cycle)

- **Mode**: run from an interactive session acting as chef (no `night.sh`
  container: no long-lived Claude token on the host yet, see below). Agents
  were spawned one by one with the role files of `.claude/agents/`.
- **Cycle**: dev (opus, ~9 min) → testeur (sonnet, ~3 min, +17 acceptance
  tests, 3 mutation checks, no bug) → relecteur (opus, ~3 min: 7 should-fix,
  0 blocker) → dev round 2 (opus, ~4 min after a usage-limit interruption,
  resumed with its context) → relecteur round 3 (~1.5 min: OK to merge,
  2 new should-fix + 3 nits) → doc (sonnet, <1 min).
  **3 round trips of 3.** Result: 62 tests in `server/ai`, `make test-server`
  99/0, lint OK. Branch `night/P2-1`, 8 commits.
- **Worked well**: the testeur and relecteur found different things (tests vs
  wire-format/security issues); the relecteur's round-1 list was concrete
  enough (file, why, fix) for the dev to fix everything in one pass. Resuming
  the same dev agent kept its context: much cheaper than a new agent.
- **Got stuck**: the relecteur's line numbers did not match the files (the doc
  agent noticed; the chef replaced them by function names). The relecteur
  cannot run tests (no Bun on its path) — fine for a reader, but say so in its
  brief. One API usage limit stopped the dev mid-fix; resuming worked.
- **Agents**: unchanged. Idea: give the relecteur the local Bun path so it can
  run one test when in doubt; ask for function names, not line numbers.
- **Idea for next night**: create a long-lived token (`claude setup-token`) so
  `night.sh` can run the same cycle unattended in its isolated containers.

## 2026-11-13 — P1-1, P2-6, P5-4, P6-3 (single instance, no team)

Done directly by the phase-0 instance between team steps. Browser checks
(Playwright on each branch's own dev stack) found one real bug the unit tests
missed (P2-6: wrong `restUrl` shape in the fixture). Lesson: for UI tasks the
testeur should also run a browser check (`tests/e2e/` from P1-7).

## 2026-11-13: P2-2 (instance A, solo) and the split with the other session

After the human fast-forwarded `main`, the two sessions split phase 2 by files:
A took P2-2 (settings store, routes, page); the other session took P2-3
(budgets) and P2-5 (model per task) in their own modules (`budget.ts`,
`routing.ts`), each creating its own tables, so no shared migration list and no
shared file except the AI README. Agreed boundaries by message before starting;
both P2-3 and P2-5 were ready before P2-2 with no conflict.

### 2026-11-13 · P2-4 (session A)

Mail triage moved from tollgate to the provider layer without moving the
pipeline: PHP keeps the queue, IMAP and caps and only swaps the HTTP call for
an internal one to Bun, which answers in tollgate's decisions shape. A P2-1
acceptance test (server/agent imports server/ai only through agent/ai.ts)
caught the first layout; the route moved to server/ai with the header check
injected from agent/ai.ts, instead of loosening the rule.
## 2026-11-13: P3-6 (instance A, solo)

After the second fast-forward of `main`, split again by message: the other
session took P2-4 (mail triage), A took P3-6 then P3-7. P3-6 reuses the app
tools through the registry instead of adding PHP, so it touched only one new
folder and one line of `server/agent/index.ts`. The real-stack check found
nothing in the tool; it found that the owner API ignores an unknown preset
(noted in the report).
## 2026-11-13: P3-7 (instance A, solo)

Journal + undo built on the existing tools instead of new PHP: each undo is an
inverse tool call computed from the action's own result. The real-stack run
caught a script mistake (events_since needs a cursor) and a thin summary for
notes created from content only (fixed: fall back to the result's fields).

### 2026-11-13 · P5-1 (session A)

Daily digest as one agent-layer module (`server/agent/digest/`) plus a Today
card on the Dashboard. Sources are injected, so the assembly is tested without
PHP; the live sources reuse the mail read helpers and the calendar / Daily Todo
internal routes from P3-1 and P3-2. Two catches from testing: sqlite numbers
`$n` placeholders by first appearance (lesson added), and the end-to-end run
showed a phishing demo mail listed as "reply": suspicious mail is now left out,
at the Mail chip threshold.

## 2026-11-13: P2-8 (session B, solo) — start of the v2 night

The other session wrote the v2 night plan (`reports/V2-NIGHT-PLAN.md`) and the
split; this session owns `TASKS.md` on main and marks the other column's
branches ready on request. P2-8 merges two tables into one paged timeline; a
mutation (tie condition) survived until the paging test inserted seconds out
of order, a reminder that test data that grows with time hides cursor bugs.
## 2026-11-13: P2-7 (session B, solo)

Read the MCP authorization spec (2025-11-25) first: it changed the plan (the
plan said "reuse apps/oauth2"; that app's admin-registered clients and
whole-account tokens do not fit self-registering MCP clients acting as one
agent). The OAuth server lives in Bun and issues its own tokens. The browser
run (logged out → login → consent → app callback) passed first time; the only
surprise was a type import line already changed by P3-7 (caught by lint, not
by vitest, which does not typecheck).
## 2026-11-13: P5-6 (session B, solo)

The assistant is an agent account, so it needed no permission code of its
own: everything goes through callTool. The dev mock could not drive a tool
loop on the real stack, so it learned one dev-only convention (`mock-tool:`);
the browser screenshots then found two UI bugs the DOM tests could not see
(z-index under the app's mobile drawer, text of two turns glued together).
### 2026-11-14 · P5-2 (session A)

AI reply drafts reuse what was there: `ai.forTask` (P5-1) for the model and
budget, the Mail bridge for drafts, `mail_send` with its approval for sending.
The end-to-end run caught what the fixture could not: on a fresh stack the mail
text is not stored yet, so the model saw only headers; the body is now fetched
first. Work was split around a usage-limit pause: a WIP commit with numbered
resume steps in the report made the restart cheap.

### 2026-11-14 · P5-3 (session A)

Filing rules split along the plan: a pure engine that runs on every new mail
without AI, and the AI only turning a sentence into that same data, checked by
the same validator (folder = enum of real folders, Trash never offered). A
claim table makes filing idempotent, which the reclassify button exercises in
the end-to-end run.

### 2026-11-14 · P5-5 (session A)

Nextcloud Mail already had one-click unsubscribe in PHP but no React UI and
nothing for agents. Kept its route for the UI, added two internal ops for the
agent tool (link frozen in the approval, re-checked before executing), and
never executed against the demo list: its domain is real (rule A1), so the
POST is covered by fakes only.

### 2026-11-14 · P6-1 (session A)

Generic install in `deploy/wavium/`, tested for real on localhost with three
fresh installs; each run found something a config check could not:
- Caddy refuses an empty global `email`;
- Daily Todo was not enabled;
- the installer gives the admin Nextcloud's sample files before any hook can
  stop it.

The post-install hook now handles the last two.
## 2026-11-13: P4-2 (session B, solo)

Done outside the v1 the other session assembled (agreed by message). Two
test-environment limits shaped the tests: happy-dom's DOMParser ignores XML
namespaces (no CalDAV multistatus in DOM tests) and `vi.mock` did not take
under the Bun runner, so components got their calendars as props and the
full route was checked in a real browser with two users (alice invites, bob
accepts).
## 2026-11-13: P4-3 (session B, solo)

The browser run found a real bug the DOM tests could not: two quick edits of
one task overwrote each other. Fixed with a per-task queue and proved by
removing the queue and watching the browser test fail. Also: /tmp (tmpfs)
filled up during the night; large scratch copies were moved, not deleted, to
a scratch folder outside the repository.
## 2026-11-17: v4 (one Claude session, solo, branch night/v4)

The owner gave the go for Messages and asked for a finished, tested and
checked v4 in one run, so the tasks shared one branch (one commit each).
The security pass found a real stored XSS in the note preview that no test
covered: the bare-URL linker also ran inside HTML attributes. Lesson: when a
renderer escapes first and then adds tags with regexes, every later regex
must skip tags. Two environment notes: Docker had run out of network
address pools (many old stopped stacks; only their empty networks were
removed), and the sandbox refused to download and run govulncheck, so that
check is left to the owner.
## 2026-11-20: V4-17 (Claude session, solo)

Asked to make the mail side "100 % operational" for daily use. Using the app
on a fresh stack found five bugs no existing test covered (no way to add a
second account from Mail, one-letter usernames for unknown providers, edits
wiping passwords and Google sign-in, triage paused after the AI was added,
filed mail invisible in its folder). Every new test was run against the old
code first and failed. Real Gmail/Orange servers were not touched (rule A1).
## 2026-11-23: V4-21 and V4-22 (Claude session, solo, branch night/V4-21)

Asked overnight for two things: the version next to the logo, opening a page
that tells what each version brought, and a sweep for the bugs a first-time
user would hit. The useful move was reading the **production log of a real
install** before touching the code: it held a 500 nobody had reported (pick an
accent colour, then a wallpaper). The cause was Atrium's own cache-buster
listener writing `theming/userCacheBuster` as a string while upstream wrote it
as "mixed", and Nextcloud refusing to change a stored value's type. Lesson:
when a fork adds a writer to a key upstream also writes, the *type* has to
match, and the failure only appears in the order colour-then-wallpaper.

The second finding came from the same log: a generated, gitignored file
(`core/js/mimetypelist.js`) is missing from the production image, so every
classic page logged a missing resource until an admin ran an occ command. The
dev stack copies the file from the release, which is exactly why nobody saw
it -- a workaround in the dev environment hid a real gap in the image.

The browser tests then crashed twice ("Page crashed"). It was not the app: the
container gave Chromium 64 MB of /dev/shm (fixed with `--ipc=host`), and the
machine itself was out of memory, swap full, with the production stack and the
dev stack both running. Worth remembering before blaming the code.

Last: every e2e test logged in as alice or bob, who have demo data, so the
screens a newcomer sees had never been opened by a test. The demo instance now
has an account with nothing in it, and a spec walks every app with it on
desktop and phone. It found no crash, but it is what makes the class of
first-run bugs above visible from now on. What it did show, in a screenshot,
is that the interface speaks two languages at once (English React parts,
translated classic pages) -- reported, not fixed: that is a translation
project.

## 2026-11-23 — V4-23: when "empty" means "I have not looked yet"

The report was "Curated shows nothing, All shows everything" on a mail account
connected minutes earlier. Three plausible causes were offered with the task
(empty preferences, classification not computed yet, inverted logic) and all
three were wrong. The production database settled it in two queries: the
account's 3354 messages were there, the triage table was empty, and the exact
SQL the Curated filter runs matched 3354 of 3354 rows. The filter was right.

The answer was in the request log. The label list never appeared with a failure
— it answered `200` nine times in two minutes while `POST /mailboxes/1/sync`
answered `428` fourteen times. The plain list says "this folder has no local
copy", which is the signal that makes the client start the first sync; the label
list ran a query over an empty cache and answered honestly that it found
nothing. Nobody was wrong about the data; one of the two endpoints could not
express "not yet". Lesson worth keeping: when two endpoints serve the same
list, the error contract is part of the API, and a faster path that skips it
brings back every bug the slow path already solved.

Two things about verification. First, the browser test written for this bug
does not reproduce it: in the dev stack a three-message folder is already
cached by the time the first list runs, so it passed with the fix removed. It
was kept as an end-to-end walk of Mail, and the bug is pinned by a controller
test and a client test, each checked by breaking the fix and watching them
fail. Writing the e2e test first and trusting it would have shipped nothing.

Second, that walk found a second bug nobody had reported: Favorites listed the
account's `\Flagged` folder, which Gmail has and Orange, Free, SFR and iCloud
do not — so the page was always empty for most people, in a sidebar entry
shown to everyone. Chasing it cost an hour down the wrong path (GreenMail
advertises no CONDSTORE, so flags set on the mail server never reach Wavium's
copy, which looks exactly like a bug in the app). Both findings are in
`docs/lessons.md`.

Rule A1 was bent, deliberately and with the owner's explicit instruction: the
diagnosis was made against their live instance. Read-only — `SELECT`s,
container logs, deployed files — no write, no mail sent, no credential read.
Without it the real cause would have been guesswork, because the dev stack
cannot reproduce the condition.

## 2026-11-24 — V4-28: the cheapest bug to write is the one that spends money

Two halves of the same card: let a person choose which folders get classified,
and let them redo mail sorted by an older set of questions. The first half is a
setting; the risk is in the second.

The interesting part was neither. `enqueue()` kept one cursor for the whole
instance (`scannedUpTo`) because it only ever scanned two folders. Add a folder
to that and there are exactly two outcomes, both wrong: the folder's mail is
older than the cursor and is never seen, or the cursor is reset and a thousand
old mails are queued as *new* mail — the lane whose budget is the whole daily
cap, spent in one pass. The fix was to give each folder its own cursor and let a
folder with no cursor start at zero in the backlog lane, which is what the very
first scan of the inbox already did. The one-time hand-over of the old global
cursor to Inbox and Spam is guarded by the presence of the new key, so no
instance rescans what it already classified. A test pins both directions: mail
already in a folder chosen later is backlog, the next mail to arrive there is
new mail.

The catch-up leaves two things alone: mail the owner corrected by hand — a
re-run must never overwrite a person's answer — and mail already queued. It
prices itself from the average of the last hundred real classifications, so the
page can say "about €0.0006" before anything runs, and a hard cap of 500 per
call sits on top of the daily backlog cap.

Then the dev stack found what six green unit tests could not. `POST /triage/backfill`
with `max` 9999 answered **500**: the framework range-checks any controller
parameter *named* `limit` against 1..500 and throws before the controller runs,
so the service's own clamp never happened. Renaming the parameter fixed it.
Lesson kept in `docs/lessons.md`: a parameter name can carry framework
behaviour, and a clamp is only tested if the value reaches the code that clamps.

Verification followed V4-23's rule: every test was checked by breaking the code
it guards — four mutations of the service, two of the UI, each failing exactly
the tests meant to catch it — and the whole thing was then run against the live
dev instance, including a staged old question set with one mail marked as
corrected by hand.

## 2026-11-24 — V4-34: the status page said "on" for a pipeline that could not dial out

This session started as an inventory, not a task: find what works in Wavium and
repair what does not. The inventory is in
`reports/INCIDENT-2026-11-24-disques.md` section 12. One thing it found is worth
keeping here, because the shape of the bug is more interesting than the fix.

Classification had 3401 mails queued and 0 classified. Not a subtle failure: the
queue's own `last_error` column held the answer in plain text, `cURL error 7 ...
for http://127.0.0.1/agent/v1/internal/ai/triage`. Nobody had read it, because
nothing surfaced it — the Mail status page showed the pipeline as enabled, which
it was, and said nothing about it being unable to reach anything.

`ATRIUM_SERVER_URL` sat in the `x-app` environment block of
`deploy/wavium/compose.yaml`, shared by `app` and `cron` through a YAML anchor.
`http://127.0.0.1:80` is correct for `app`, which runs Bun in the same
container. The triage worker runs in `cron`, where nothing listens on port 80.
A value that is right for one consumer of a shared block and wrong for the
other: the anchor made the mistake invisible, because the line reads correctly
wherever you look at it.

The same inspection found `deploy/compose.yaml` declaring no
`ATRIUM_SERVER_URL` at all, falling back to the default `http://web:8080` — the
dev stack's service name, in a stack whose services are `app`, `cron`, `db`,
`redis`. Two stacks, two different ways to be unreachable, both silent.

Both now name `app`: from the `app` container the service name resolves to
itself, so one value is right everywhere and there is no second copy to drift.
The test asserts the invariant rather than the value — declared, not loopback,
and naming a service of that same file — so it catches both failures and any
third one of the same family. Checked by breaking the code in both directions.

Two lessons worth carrying:

- **A queue that records why it failed is worth little if nothing reads the
  column.** The queue had been failing since before the disk incident: the
  `pre-v42` backup of 2026-11-23 already held 3398 pending rows, 0 classified
  and 0 AI providers. Classification had never once run in production.
- **A YAML anchor hides per-consumer assumptions.** `127.0.0.1` carries an
  implicit "in this container", and an anchor copies the text without the
  assumption. Service names carry no such assumption, which is why the fix is
  also the simpler configuration.

Deployed the same evening, on the owner's instruction: `atrium:v4.2` built from
`night/V4-34` (`6fabe4e1c54d`, `WITH_DAILY_TODO=1`), which carries V4-24 through
V4-28 as well — none of them had ever been built into an image, so the live
instance had been running `atrium:v4.1` from 2026-11-23 while five finished
tasks sat in branches. `mail_message_tag` (V4-24) went from absent to live:
`tools/list` returns 24 tools instead of 23, and the handler validates its
input. No migration to run (same `OC_Version`, so the entrypoint's code sync
and `occ upgrade` reported "No upgrade required"), which also means the
rollback is a plain image swap. A verified backup was taken first.

## 2026-11-24 — V4-35: a tag nobody could see, and a build that broke the tests

The question was whether the tag system works before handing claude-mail a
night of sorting. It does — a tag written, read back and removed on the live
instance, with no AI anywhere in the path. What did not work was the colors,
and in a way no test could have caught by looking at code alone: 668 of the
676 tagged mails carried a tag whose color was the column default, `#fff`,
drawn as white text over 14% white. The feature was complete, the data was
right, and the owner saw nothing. It took reading the live rows to find it.

Two lessons.

A column default is a decision. `mail_tags.color DEFAULT '#fff'` reads as
harmless until something inserts a row without choosing, and then the default
*is* the choice — here, for 99% of the rows. The fix had to go in both places:
the writer, so new tags get a color, and the reader, so the rows already
written become visible without a migration.

A build that leaves its context behind poisons the test run. `deploy/build.sh`
extracted the tree into `deploy/src` and kept it; `bun test server/` matches
any path containing `server/`, so every server test ran twice, the second time
against a tree the same script had stripped of `deploy/`. `make test` had been
red since yesterday evening's image, on a tree where nothing was wrong. The
leftover was gitignored, which is exactly why nobody saw it.

Not deployed: the color fixes are PHP and web code and need an image, which is
the owner's call. The tagging tonight needs none of it.

## 2026-11-25 — V4-36 and V4-37: a stale list, and a pipeline with no "now"

Two lessons from one night, both about the gap between a thing being true and
a person being able to see that it is true.

Six mail folders the external sorter needed "did not exist". They existed on
the mail server the whole time — a raw LIST returned all 21 boxes while the
database held 15. The trap was in the diagnosis, not the fix: `occ
mail:account:sync` without `-f` silently skips the folder sync for two hours,
so my first measurement said "the folders are not on IMAP either" and pointed
at the wrong hypothesis. The lesson is to read what a command *refuses* to do
before trusting what it reports. A guard that returns early is an answer about
the guard, not about the world.

The owner's own attempt had really failed, and failed in the worst shape: the
`CREATE` reached the server, a later step threw, so the call was reported as a
failure *and* the resynchronisation at the end of that same function never ran.
A half-success that reports total failure is worse than either, because it
teaches the person that the feature does not work while quietly doing half of
it. Which step throws is still unproven — naming it needs a write to a real
mailbox — so it is written up as a task with a reproduction recipe instead of
being guessed at in a commit message.

Then V4-37, which is the same shape seen from the other side. The
classification pipeline only ever ran from a five-minute cron job, so every
action a person could take — switch it on, add a provider, pick a folder — was
answered by silence. The button that fixes it is thirty lines; the part worth
remembering is that it clears the backoff pause first. A pause exists to stop a
*job* hammering a failing service, and the moment a human presses a button is
exactly the moment the old pause is least relevant. One press, one attempt, and
the backoff arms itself again.

Deployed together as atrium:v4.3 with V4-35's tag colours.

## 2026-11-25, V4-39: the direction of the connection

The owner wanted to talk to `claude-mail` from Wavium rather than from a
terminal. The feature sounds like a chat window. Almost all of the work was one
decision that has nothing to do with chat: which side opens the connection.

The obvious design is a bridge — Wavium calls the agent on the host, the answer
streams back. It is also the expensive one. The app containers sit on a network
marked `internal: true` and have no route to the host; a bridge means opening
one, putting a listener on the owner's machine, and shipping a shared secret
into a container whose job is to serve web pages. And the agent's credentials
are a *personal Claude subscription*: a container would either have to hold
them or lose the machine the agent works on.

Turning it around costs one thing — there is no push, so the answer arrives
when the agent next checks in — and that cost turned out to be imaginary. A
real agent run takes tens of seconds whatever happens, so a ten-second poll is
not what the person waits for. What they actually need is to know *where* their
message is, which is why the panel says "waiting to be picked up", "picked up
and being worked on", or "paused, so it will not read this", and never shows a
typing indicator it would have to invent.

Two smaller things worth keeping.

The first runner I wrote parsed JSON with `python3`, which the test container
does not have — so the script could not be tested, which is how scripts like
this rot. Rather than skip the test I added a plain-text pair of routes beside
the JSON tools, and the runner now needs nothing but `curl`. The dependency was
the bug; the test was just the thing that noticed.

And the dev stack earned its keep again. Everything passed — 424 server tests,
262 web tests, lint — and `make up` then refused to boot: I had put
`agentChat.ts` next to `AgentChat.tsx`, two files differing only in case. No
unit test can see that, and on a case-insensitive filesystem it is not a
warning but a broken checkout. Renamed to `chatModel.ts`, the convention the
shell already had.

## 2026-11-29 — V4-40: the run, not just the answer

The owner asked to see what `claude-mail` is doing while it works, "comme dans
un vrai terminal". V4-39 had deliberately written "no streaming, there is
nothing to stream" into ADR 0011, which made this look like a reversal. It was
not: what the ADR had decided is the *direction of the connection*, and that
does not move. The agent still asks.

The piece worth keeping is where the parsing went. The runner has to read the
CLI's `stream-json` to know what happened — except it does not, and that is the
whole trick. It pipes the lines to Wavium without opening one, and the server
reads them, where JSON is free. V4-39's lesson (a runner that needed `python3`
to parse JSON could not be tested, so plain text became the rule) pointed
straight at this. The consequence found itself: once the server understands the
run, it also understands the run's *result*, so the answer is written to the
thread by the server and a streaming runner has nothing left to say. The runner
now speaks only when the run failed — which is V4-25's rule, untouched.

Two things cost more than expected.

A trace is a tempting place to be sloppy. Everything an agent touches goes
through it: mail bodies in tool results, arguments, tokens if anyone is
careless. It is also *shown in a browser* and *kept in a table*. So it stores
previews, not payloads — 400 characters of a tool result, text capped,
credential-shaped strings blanked before they are written, 2000 steps kept per
agent and the rest dropped on write. Saying "the owner can already see their own
mail" would have been true and still wrong: the thread is a record, the trace
is chatter, and they should not be kept the same way.

And `git checkout <file>` to undo a deliberate break restored three files from
HEAD instead — they had never been committed, so an hour of work went with
them. The break-it-and-watch-it-fail habit is right, but the undo has to be a
copy taken first, not the index. Everything was rewritten from the session and
committed before the next experiment.

## V4-41, and a tag that could not be a sixth word — 2026-12-01

The ask was four words long: a ✅ tag for mail that needs nothing more. The
first question it raised was where it belongs, and that one was worth the
detour. Wavium already has two things called tags: the five words V4-24 gave an
agent, which are a *reading* of the classification and therefore stored nowhere,
and Mail's own tags, which are rows plus a keyword on the mail server.

The pull was to make ✅ the sixth word — one list, one tool, one vocabulary.
That would have been wrong, and the reason is the whole point of V4-24's design:
the five are derived because a classifier can answer them. Nothing in
`questions.json` can answer "have you dealt with this". A column for it would
have been a classification of an act, kept in the table that holds beliefs about
the mail, and the UI and the agent would have had to agree on a threshold for
something that has none.

So the vocabulary now spans two stores, and the code says so out loud:
`splitTags()` separates them at the door, `patchFor()` refuses `done` with a
sentence explaining it has no column to write, and the conflict rule — the
owner's hand-made answer wins — applies only to the five, because being dealt
with makes no claim about what a mail *is*.

The second thing: how the tag reaches an instance that already exists. A
migration was the obvious answer and the wrong one. `occ upgrade` runs an app's
migrations when its `info.xml` version moves, and the deploy path deliberately
does not move it; the entrypoint runs *core* migrations by hand for exactly that
reason. `createDefaultTags()` was no better — it only ever runs when an account
is added, and this instance's accounts are a month old. Created on demand it is,
in the three places that need it to exist, idempotent and racing safely on its
own unique index. No schema change at all for a feature that adds a tag.

Also worth writing down: the break-it-and-watch-it-fail habit paid for itself
immediately. The first version of the ✅ test passed with the code broken —
nothing asserted that a *listed* row carries the tag, only that the write
returned it. The missing assertion was the test.

## V4-43: the guess that was wrong — 2026-12-01

"L'entrée est moche" is four words of evidence, and the temptation was to
answer it with the first thing that explains it. Form controls do not inherit
`font-family`: a `<textarea>` falls back to monospace in most browsers, which
makes a text box look exactly that kind of wrong. It was a good theory, it is
the right answer in most codebases, and it was already fixed here — line 128 of
`ui.css`, since the first commit of the design system.

Reading the rules instead found three defects that no single guess would have
covered: a `min-height` on every textarea that made `rows` decorative (the
assistant's two-line composer stood at 108px), nothing styling
`:-webkit-autofill` so a saved password arrived with the browser's own colours
painted over the login field, and a chat composer built out of a Material
filled field — floating label, underline, resize handle — when what it needed
was a box that is one line tall until the text makes it taller.

The lesson is not "don't guess", it is "grep before you fix". A styling
complaint is cheap to investigate and expensive to answer from memory, because
the plausible cause and the actual cause look the same from the outside.

One thing worth copying: the fixes live in CSS, where there is nothing in the
DOM to assert — so the test reads `ui.css` as text and asserts the rules we
decided on, the same trick `whatsnew.test.ts` uses on `CHANGELOG.md`. Putting
the old `min-height` back fails it.

## V4-44 — "make all of it faster" (2026-12-01)

A request this wide invites a rewrite. Measuring first turned a vague brief into
one change: on the Pi every layer of our own (Bun, the agent SQL, the pollers,
the bundles) was already cheap, and what a person waits for is PHP at ~250 ms a
call. So the question became "how many of those does a page load wait for in a
row?" -- three, of which one was only there because the code asked who you are
before asking anything else. Now two. The rest went into the report as
measured and left alone, with the reason.

## V4-CHAOS — a mode whose whole point is mess (2026-12-09)

"Confetti and mess all over the screen" is the rare brief where more is the
goal, so the work was in the fences, not the fireworks: an overlay that takes no
pointer, a shake with no fill so no transform is left on the page (the lesson
already written next to the v4 motion rules), a cap and a loop that stops
itself, and a "Calm down" button that lives outside the shaking wrapper. One
small module wired from `applyTheme`, no library: canvas, CSS keyframes and a
two-node WebAudio pop are enough. The test that bites is the cap: remove it and
fifty clicks leave 2000 confetti in the air.

## MAIL-THEME-CONTRAST — HTML mail unreadable in dark theme (2026-12-09)

The audit found it, the cause was one word: the reader frame said
`color-scheme:normal` while the page said `dark`, and a frame whose scheme does
not match its page gets an opaque canvas of its own -- white -- under the light
text it was handed. The owner chose "white sheet" over trying to darken
arbitrary HTML: HTML mail is designed for paper, so it gets paper; plain text
has no design of its own and follows the theme. The test does not trust the CSS
string, it models what the browser paints (own background, else see-through
only if the schemes match, else the opaque canvas) and measures the contrast;
without the fix 4 of its 5 cases fail.

## UI-UNSLOP — a polish pass, not a redesign (2026-12-09)

The `unslop` skill, run in polish mode: the screens were already designed, so
the job was to find the few tells left and leave everything else alone. The
audit handed over was right and short of a few items (six uppercase captions,
not three; six 700 weights; a coloured glow on the QR scan line). The real
decision was which loops to keep: a loop stays only where something is going
on right now (a run, a send, a pairing wait, classification running) or where
it explains direction (the mail flow threads). The regression test reads the
stylesheets as text and keeps an explicit list of those live loops, so a new
float or pulse has to argue its way in. Putting two removed tells back makes
three of its six tests fail. One real bug surfaced on the screenshots and was
left for a Mail task: three row actions do not fit under the avatar since V4-41.
## AUDIT-FEATURES — inventory of every feature, each one tested (2026-12-08)

An audit agent, no code changed. 156 features, one row each, in
`reports/AUDIT-FEATURES.md`: 139 OK, 4 KO, 12 partial, 1 not verified. The four
suites were green (server 452, web 282, PHP 130 + 106, Daily Todo 136); every
KO came from the browser, not from a unit test. That is the useful lesson: the
dark-theme mail body (light text in a white frame) and the icon over each
subject only show on a real screenshot, so the audit spec measured colours and
took captures instead of trusting the vitest run.

Two e2e failures turned out to be the audit's own doing (a mail it had starred,
a rule it had filed), which is worth knowing before blaming a test: restore the
state, run it again. What stayed red after that went into `TASKS.md` as
AUDIT-KO-1 to AUDIT-KO-5. A safety check refused live mail deletion and
approval cancelling; those paths are left to the automated tests.
## AUDIT-WEAKNESSES — a read-only audit (2026-12-08)

The worst finding was not where an audit usually looks. The agent layer,
OAuth and the webhook guards held up well. The "never delete a mail" rule
broke in the plain PHP code around them: removing a mail account, or deleting
a folder that only holds mail Wavium kept, hands those rows to an upstream
cleanup job that deletes orphans. That job never heard of `server_gone_at`.
The sync path had already been taught to move kept mail first. The two paths
a person triggers by hand had not. Lesson: once a rule is non-negotiable,
grep every caller that deletes the parent row, not only the code that deletes
the mail itself. Report: reports/AUDIT-WEAKNESSES.md (1 critical, 4 high).
