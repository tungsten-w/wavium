# Changelog

Wavium (formerly Atrium) is a hard fork of Nextcloud 34.0.5. Versions are
tagged in git (`v1`, `v2`, ...).

## v4.9

- **Chaos, a third kind of animation.** Settings > Appearance > Animations now
  has Chaos next to Lively and Calm: every press throws confetti and shakes the
  page with a little pop, every key you type sends an emoji out of the field,
  and buttons, links and cards wiggle under the mouse. Off by default, per
  device; a "Calm down" button in the corner turns it off in one click, and
  nothing of it runs when your system asks for reduced motion.
- **Fixed: some mails were unreadable depending on the theme.** A mail
  written in HTML could show light text on a white page (dark theme) or the
  other way round. HTML mails now always open on a white sheet with dark text,
  like a letter, whatever the theme; plain-text mails take the theme's colours.
- **A calmer look.** Fewer decorations that only said "AI-made": no more washes
  and glows on the login page, no endlessly floating or pulsing elements,
  labels in normal case instead of capitals, lighter bold, real icons instead
  of ✓ and ✗ characters, and spacing on one even grid.

## v4.8

- **Coming back to Mail is instant.** Every time you switched to another app
  and back, Mail started from nothing: your accounts, then your folders, then
  your messages, three waits one after the other. It now shows the list you
  left right away and refreshes it behind the scenes -- the same when you go
  back to a folder you already opened. Nothing is written to disk: a reload or
  logging out forgets it.

## v4.7

- **Every page opens faster.** Opening Wavium, or any app in it, asked the
  server who you are and waited for the answer before asking for anything
  else (your apps, your settings, your agents). Those questions now go out
  together: one wait less, about a quarter of a second on a Raspberry Pi,
  every time a page loads.

## v4.6

- **The box you write in looks like one.** The assistant panel's message box
  was a form field pretending to be a composer: a grey slab with a floating
  "Message" label, a resize handle in the corner, and the same height whether
  you had written one word or ten lines. It is now a rounded box one line tall
  that grows with what you write, with the hint written in it instead of a
  label hanging over your text. Same for talking to your own agents.
- **Fixed: a saved password made the field unreadable.** Where the browser
  filled a login in for you it painted its own background and text colour over
  the field -- square corners over a rounded box, dark text on near-white,
  whatever the theme. Those fields now keep the colours of the page.
- **A text box is the height it says it is**: a field asking for two lines was
  being stretched to five by a minimum height that applied to all of them.
- Smaller things in every text field: the cursor takes the accent colour, hint
  text keeps a readable contrast (Firefox dimmed it), and multi-line text has
  room to breathe.

## v4.5

- **A ✅ tag, for mail you have dealt with.** Sorting mail tells you what each
  message *is* -- important, a sale, school, spam -- and nothing about whether
  you are done with it. Press the tick on a message, in the list or while
  reading it, and it carries a ✅: the one thing the classifier can never guess,
  because it is something you did. It is one of Mail's own tags, stored as an
  IMAP keyword, so the same tick shows on your phone and in any other mail
  client, and it exists on every account without you creating it.
- **Your agents can tick mail off too**, and ask for what is left: the agent
  tool that sets the five words takes `done` as well, and mail can be listed by
  what still needs doing. Marking a mail done is allowed even on a mail you
  filed by hand yourself -- being dealt with is not a claim about what the mail
  is, so it does not overrule your answer.
- **You can watch an agent work.** Talking to `claude-mail` used to show its
  final text and nothing before it, so a run that takes a minute looked like
  nothing was happening. The panel now shows the run as it goes: the text as it
  arrives, every tool the agent reaches for, the result it got back, and how
  long the whole thing took.

## v4.4

- **You can talk to your own agents, from Wavium.** An agent like
  `claude-mail` runs on your machine with its own AI and used to be reachable
  only from a terminal. The assistant panel now has a "Talking to" picker:
  pick the agent, write to it like you would to a colleague, and its answer
  comes back in the same thread. Settings > AI lists the agents you can talk
  to, with a button to open the conversation -- they bring their own AI, so
  this works even with no provider configured.
- The panel says where your message actually is -- waiting to be picked up,
  picked up and being worked on, or "paused, so it will not read this" --
  instead of showing a typing indicator it would have to invent.
- An agent that fails, times out or says nothing tells you so in the thread,
  rather than leaving you waiting.

## v4.3

- **Mail: "Run now".** Classification used to start only on its own schedule,
  up to five minutes after you turned it on, picked a folder or added an AI
  key -- so every one of those looked like nothing had happened. The button
  next to the Classification switch runs it immediately and says what came of
  it: how many mails were classified, how many are queued, or why nothing
  happened. One press also clears a backoff pause: a pause exists to stop the
  schedule hammering an AI that keeps failing, and a person pressing once is
  not hammering.
- **Fixed: tags were painted white on white.** A tag Wavium discovered on the
  mail server carried no colour, and the column it is stored in defaults to
  white -- so 668 of the 676 tagged mails showed a white chip on a white
  background, a tag you could not see. Every tag now gets a colour, the ones
  already stored included, and the two tags an agent can set that had no
  colour of their own (spam, promotion) got one.
- **Agents can tag mail.** An agent could read the classifier's answer and
  star a mail; that was its whole write access. It can now set and remove the
  five tags, which is what sorting mail actually needs.
- **Fixed: classification could never reach the AI.** On both production
  stacks the queue failed on every mail with "cURL error 7: Failed to connect
  to 127.0.0.1 port 80" -- the classifier asked the web server for its own AI
  settings over a loopback address that answers nothing inside a container.
  3401 mails had been waiting.
- **Classification turns itself on when an AI provider is added**, instead of
  staying off behind a switch only an admin ever sees. Everything built on it
  -- Curated, the category chips, "Needs action", "Why is this mail here?" --
  was dead with it.
- **You choose which folders are classified**, per account. The pipeline only
  ever looked at Inbox and Spam. Changing the question set also re-asks about
  mail already classified, instead of leaving an account's history on the old
  questions forever.
- **A category for school and university** (`etudes`): a timetable, an exam
  result and a tax notice used to come out as the same thing. The four labels
  that no mail could ever carry -- school, finance, calendar, unknown -- are
  gone from the interface.
- **Fixed: the twice-daily mail brief failed silently under cron.** It died
  with "failed to run command 'claude'" and left the previous brief in place,
  so there was nothing to notice.
- Build: a release build no longer leaves a 478 MB copy of the repository
  inside the repository, which had been making the test suite run twice
  against a half-stripped tree.

## v4.2

- **Fixed: a mail account you had just connected looked empty.** Mail listed
  nothing with the default "Curated" filter -- "This folder is empty" -- while
  "All" showed every message. The two lists ask for mail differently: the plain
  one answers "this folder has not been copied here yet", which starts the first
  sync, and the filtered one simply found nothing and said so. Nothing ever
  started that sync, so Curated stayed empty until the next scheduled one.
- **A filter that hides everything now says so**, names the filter and offers
  "See all mail", instead of looking exactly like an empty folder.
- **The filter you pick is remembered** (per device), so Mail opens where you
  left it instead of always on Curated.
- **Fixed: Favorites was always empty.** Gmail has a "Starred" folder to list;
  Orange, Free, SFR, iCloud and most IMAP servers have none, so the page had
  nothing to show. It now lists everything you starred, whichever folder it is
  in, and says "No favorites yet" when there is nothing rather than reading as
  an empty folder.
- **Fixed: adding a mail account failed with "HTTP 400" and no reason.** The
  mail server's answer -- wrong password, server unreachable, wrong port -- was
  thrown away before it reached you. It now says which server refused and what
  it said. App passwords (Gmail, iCloud, Yahoo, Outlook) are also accepted with
  the spaces those providers print them with.
- **Agents could not see mail that had not been classified yet.** On an
  instance with no AI set up, `mail.list` with the Curated filter matched
  nothing at all. Mail with no category counts as shown, like in the interface.
- Tests: Mail is now walked end to end by a browser test -- connecting an
  account, reading, starring, every folder, sending a message to yourself,
  search, archiving -- and the demo instance has someone with mail waiting on
  the server and no account yet, which is the state this version is about.

## v4.1

- **The version is written next to the logo** in the header. Click it to see
  what each version brought (Settings > What's new), the newest first, with the
  one you are running marked.
- **Fixed: Notes dropped letters while you typed.** Typing at a normal pace in a
  note lost characters -- "Courses" was saved as "Couses" -- because the editor
  was being overwritten with a copy of the text that predated the last
  keystrokes. Nothing was lost on the server: what you type is now what is
  saved, letter for letter.
- **Fixed: changing the accent colour failed on a new account.** Every new
  account is given a random accent colour, and the first time the person chose
  their own in Settings > Appearance, the request answered "Internal server
  error" and the colour did not change. Accounts already in that state repair
  themselves at the next change.
- **Fixed: choosing a colour and then a wallpaper failed.** Settings >
  Appearance answered "Internal server error" on every wallpaper change once
  the accent colour had been changed, and kept doing it. (Both halves of
  Wavium wrote the same setting with a different declared type, which
  Nextcloud refuses.)
- **Fixed: a fresh install logged an error on every classic page** for a file
  the image did not carry (`core/js/mimetypelist.js`, generated and therefore
  not in the repository). Installs made before this version can also get it
  with `occ maintenance:mimetype:update-js`.
- **Fixed: a mail account added with a command had no tags**, so every sync
  logged an error and never marked anything important. Adding an account in
  the interface always worked; existing accounts can be repaired with
  `occ mail:account:add-missing-tags`.
- Tests: the Messages browser test was reading the page before it had finished
  loading, so it skipped the very flow it checks. The demo instance now has an
  account with nothing in it, and the
  browser tests walk every app with it, on desktop and on a phone -- the
  screens a new person sees first were never opened by a test before. The
  browser used to die mid-run on a small machine; it no longer does.

## v4

- **Messages: your phone's texts in Wavium** (ADR 0010). Link your Android
  phone with a QR code (or your Google account) and read, search and answer
  SMS and RCS. Wavium keeps a copy of every text, even those deleted on the
  phone; names come from Contacts; "phone offline" is said plainly. Agents
  can read texts, and every text they write waits for your OK; one-time
  codes stay hidden from them unless you allow one. Texts are in the header
  search, and the morning digest says which ones wait for a reply. The link
  runs in a small Go service (`services/gmessages`, libgm pinned): on with
  `docker compose --profile messages up -d`; the dev stack runs a fake phone,
  the public demo made-up conversations.
- **Mail: "Why is this mail here?"** in plain words under each mail, and
  **Wrong?** to fix it: the mail moves at once, and the next mails from that
  sender are sorted the way you said.
- **Agents**: a **Test** button for the doorbell (webhook); each token shows
  when and from where it was last used, and revokes in one click; **quiet
  hours** (no doorbell and no ping at night unless urgent, what waits is in
  the morning digest).
- **Demo polish**: a too-big file is refused before uploading (Files, Mail
  attachments); the demo AI answers in your language; the Dashboard's
  "Important mail" shows what the classifier calls important.
- **More motion**: moving between apps slides the page, the light/dark
  switch grows as a circle from your click, buttons ripple, notifications
  arrive on a spring (all off with Calm or reduce-motion).
- **Security check**: fixed a stored XSS in the note preview (a link in an
  image's description could add script); stricter cleaning of pasted mail
  HTML; the web server no longer serves UI sources, `services/` or
  `reports/`; Permissions-Policy everywhere, CSP and COOP on the app page;
  test tooling updated (no known vulnerable package left).
- **Installing**: a fresh install now works on **arm64** (a Raspberry Pi, an
  Apple Silicon Mac, an ARM server) — the build took the x86-only Bun — and on a
  **local network**, where there is no public name for Let's Encrypt to certify:
  `WAVIUM_TLS_ISSUER=internal` serves Caddy's own certificate, an IP address
  works (a browser sends no name for one, which used to fail the handshake), and
  alternate ports keep their port in every redirect. An app that a new version
  adds (Messages here) is now switched on by an update too, not only by a fresh
  install.
- Tests: browser tests open every app (desktop and phone) with a screenshot
  each, in CI.

From friends' feedback on the v3 demo:

- **It moves now**: pages fade up, lists and cards arrive one after the
  other, buttons react to the press, the logo writes itself in on the login
  page, done tasks strike through. Settings > Appearance > Animations: Lively
  or Calm (per device); the system's reduce-motion setting is respected.
- **Settings > Your data**: where each kind of your data is stored on the
  machine (files, versions, trash, database and its tables, Docker volumes),
  with sizes and a copy button. Hidden host paths in the public demo.
- **Is it safe to install?** A yes / partly / no chart of Wavium next to
  Nextcloud, Proton, Google and Microsoft 365, in the app and the README.
- **Mail > Status > Where your mail goes**: per address, threads that split
  into important, everyday, hidden by Curated, spam and not sorted yet, then
  into categories. Hover for numbers, click a category to open it.
- Fix: the Theme previews in Settings > Appearance were empty.

## v3

- **Public demo mode** (`ATRIUM_PUBLIC_DEMO=1`, `deploy/demo/`): anyone can
  try Wavium with shared accounts and fake data.
  - Login page: "Log in as Alice / Bob" in one click.
  - A banner says it is a demo, when it resets, and links to **Give
    feedback** (GitHub issue forms); also in the account menu.
  - Locked for strangers: passwords, accounts, mail servers, 2FA, share
    links, federation, external storage, personal AI providers, webhooks,
    local network access; quotas.
  - `deploy/demo/setup.sh`: one command to start, reset, or install the
    nightly reset.
- `ATRIUM_BIND`: publish the dev stack on a VPN address for a reverse proxy.

## v2.1

- **Logo everywhere**, drawn inline so it can never be a broken image (login,
  header, boot screen, agent consent page).
- **Leave Google easily**:
  - known mail providers fill in their servers;
  - Sign in with Google for Gmail (admin page to set it up);
  - Settings > Move from Google for Gmail, Calendar (subscribe or import
    .ics), Contacts (.vcf) and Drive.
- **Settings > Tutorial**: an illustrated nine-step tour.
- **One-command install**: `bash deploy/wavium/install.sh`.

## v2

- **Name and logo**: Wavium everywhere a person sees it (login, header, tab,
  app icon); code identifiers keep `atrium`.
- **Mail**: tags, HTML compose, undo delete, contact autocomplete,
  conversation view, snooze.
- **Calendar**: attendees and answers to invitations, subscriptions,
  appointment pages, classic event URLs.
- **Tasks**: repeating tasks, manual order, list sharing.
- **Agents**: several agents per user with an activity page, OAuth 2.1 for
  MCP (custom connector on claude.ai), built-in assistant panel.
- **Install**: `deploy/wavium/`, a generic install with automatic HTTPS
  (Caddy), with backup and restore.
- A demo instance with fake data and a keyword-based demo AI
  (`deploy/dev/demo.sh`).

## v1

- React UI served by Bun in place of Apache; the agent layer (MCP + REST,
  permissions, approvals, events) with tools for Mail, Calendar, Tasks,
  Contacts, Files, Notes, Activity and Daily Todo, plus cross-app search and
  undo.
- AI provider layer (Anthropic, OpenAI, Mistral, OpenAI-compatible, Ollama),
  Settings > AI, budgets, a model per task.
- Mail organiser:
  - classification on the AI of your choice;
  - morning digest;
  - AI reply drafts (never sent without a click);
  - filing rules in plain language;
  - scam detection;
  - assisted unsubscribe;
  - mail → calendar / tasks.
- Mail is never deleted; Wavium keeps its own copy.
