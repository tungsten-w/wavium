# AUDIT-FEATURES: inventaire de chaque fonctionnalité, chacune testée

- Branch: `night/AUDIT-FEATURES` · Instance: audit agent (Claude) · Date: 2026-12-08
- Status: done (audit seul, aucun code modifié)

## Résumé

156 fonctionnalités inventoriées et testées : **139 OK, 4 KO, 12 partiel, 1 non vérifié**.

| Groupe | Lignes | OK | KO | partiel | non vérifié |
| --- | --- | --- | --- | --- | --- |
| Shell | 16 | 16 | 0 | 0 | 0 |
| Réglages | 23 | 16 | 0 | 7 | 0 |
| Mail (UI) | 30 | 26 | 3 | 1 | 0 |
| Mail (backend Atrium) | 11 | 11 | 0 | 0 | 0 |
| Calendrier | 5 | 5 | 0 | 0 | 0 |
| Contacts | 2 | 1 | 0 | 1 | 0 |
| Tâches | 4 | 4 | 0 | 0 | 0 |
| Notes, Fichiers, Activité, Daily Todo, Tableau de bord | 8 | 7 | 0 | 1 | 0 |
| Messages | 7 | 6 | 0 | 1 | 0 |
| Couche agents | 29 | 29 | 0 | 0 | 0 |
| Couche IA | 11 | 11 | 0 | 0 | 0 |
| Serveur Bun et clients Nextcloud | 9 | 7 | 0 | 1 | 1 |
| Outillage | 1 | 0 | 1 | 0 | 0 |
| **Total** | **156** | **139** | **4** | **12** | **1** |

KO (détails dans les tableaux, lignes dans `TASKS.md`) :

1. **AUDIT-KO-1** Mail : en thème sombre, le corps d'un mail HTML est illisible
   (texte clair `rgb(225, 226, 232)` dans un cadre blanc, contraste ≈ 1,3:1),
   même pour un mail démo ordinaire. Le bug connu est confirmé.
2. **AUDIT-KO-2** Mail : juste après « Archiver » depuis la liste, la vue Archive
   affiche « This folder is empty » pendant 90 s alors que la barre latérale
   compte 1 (`mail.spec.ts:220`).
3. **AUDIT-KO-4** Mail : dans chaque ligne de la liste, une icône recouvre la
   première lettre de l'objet (bureau, 1280 px, clair et sombre).
4. **AUDIT-KO-5** Outillage : `make test-e2e` échoue sur le Pi :
   `newcomer.spec.ts:50` dépasse son délai de 90 s, et `mail.spec.ts:105`
   (AUDIT-KO-3) est instable (il compare l'heure relative et des puces chargées
   après coup).

Les suites automatiques sont vertes : `make test-server` 452/452 (1 sauté),
`make test-web` 282/282, `make test-php` 130 + 106, Daily Todo 136/136.

## Done

- Inventaire des fonctionnalités visibles par un utilisateur ou par un agent :
  shell React (`core/web/shell`), pages de réglages, chaque app `apps/*/web`
  qui a une UI React (Mail, Calendar, Contacts, Tasks, Notes, Files, Daily Todo,
  Dashboard, Activity, Messages), parties Atrium de `apps/mail/lib` (tri, copie
  locale, opérations en attente), couche agents `server/agent` (79 outils MCP,
  routes REST, approbations, événements, API propriétaire, OAuth), couche IA
  `server/ai`, serveur Bun et compatibilité des clients Nextcloud.
- Chaque ligne testée, preuve la moins chère d'abord : suites automatiques
  (cartographiées fichier par fichier), puis appels réels sur la pile de dev
  (`http://localhost:8093`, projet `atrium-audit`), puis Playwright.
- Pour les appels agents, un agent de test `audit-bot` a été créé pour alice
  (préréglage `everything`, mail `send`/`delete` = approbation). Un fournisseur IA
  **mock** d'instance a été ajouté par admin (règle A2 : aucune vraie clé).
- Aucun code corrigé. Fichiers modifiés : ce rapport, `TASKS.md` (réclamation +
  lignes AUDIT-KO), `docs/agents-journal.md`.

## Tested

Suites lancées (toutes avec `COMPOSE_PROJECT_NAME=atrium-audit ATRIUM_PORT=8093`, via `sg docker`) :

| Réf. | Commande | Résultat vu |
| --- | --- | --- |
| [TS] | `make test-server` | `452 pass, 1 skip, 0 fail, 3067 expect() calls, Ran 453 tests across 54 files` (skip : « a 2.5 GB chunked upload does not fill the memory ») |
| [TW] | `make test-web` | `Test Files 49 passed (49)`, `Tests 282 passed (282)` |
| [TP] | `make test-php` | `OK (130 tests, 374 assertions)` (Atrium core) puis `OK (106 tests, 450 assertions)` (Mail Atrium) |
| [TD] | `make test-daily-todo` | 136 lignes `PASS`, 0 `FAIL`, `exit=0` |
| [E2E] | `make test-e2e` (1er passage, pile déjà utilisée par l'audit) | `11 passed, 2 failed` (6 sautés par le mode série) ; relances ciblées ci-dessous |
| [E2E-R] | relances Playwright ciblées (même image `mcr.microsoft.com/playwright:v1.49.1-noble`, `--timeout=300000`) | voir lignes Mail et « Outillage » |
| [AUD] | spec Playwright d'audit **non commitée** (thème sombre + ouverture de chaque page de réglages) | `4 passed (1.9m)` |
| [L] | appels réels `curl` (Basic auth comptes démo, en-tête `OCS-APIREQUEST: true`) et `POST /agent/v1/tools/<outil>` avec le jeton de `audit-bot` | cité ligne par ligne |

`make lint` n'a pas été lancé : aucun code n'a changé (seulement du Markdown).

Légende des statuts : **OK** = vérifié qui marche ; **KO** = vu cassé ;
**partiel** = seule une partie est vérifiée (souvent : la page s'ouvre sans
erreur, ses actions ne sont pas testées) ; **non vérifié** = rien de probant,
avec la raison.

### Shell (`core/web/shell`)

| Fonctionnalité | Emplacement | Test auto ? | Comment tester | Statut | Preuve |
| --- | --- | --- | --- | --- | --- |
| Connexion (formulaire, mauvais mot de passe reste sur la page) | `core/web/shell/Login.tsx`, `loginBody.ts` | oui : `shell.ui.test.tsx`, `loginBody.test.ts`, e2e `smoke.spec.ts` | [TW] + [E2E] | OK | [TW] « login: posts the form, wrong password stays on the page with an error » ; [E2E] `✓ smoke.spec.ts:42 wrong password stays on the login page` |
| En-tête : apps activées, ordre enregistré | `Shell.tsx`, `apps.ts` | oui : `shell.ui.test.tsx` | [TW] | OK | « the header lists the enabled apps… », « the saved app order is used » |
| Page classique ouverte dans un cadre | `LegacyFrame.tsx` | oui : `shell.ui.test.tsx` | [TW] | OK | « a classic page opens in a frame » |
| Recherche globale (toutes les apps) | `Search.tsx`, `server/agent/search` | oui : `search.ui.test.tsx`, `search.test.ts` | [TW] [TS] + [L] outil `search` | OK | [L] `search {"query":"Bob"}` => `{"results":[{"app":"mail","kind":"message",…"title":"Dîner samedi ?"…` |
| Panneau assistant : réponse en flux, lignes d'outils, approbation dans le panneau | `Assistant.tsx`, `server/agent/assistant` | oui : `Assistant.ui.test.tsx`, `assistantModel.test.ts`, `assistant.test.ts` | [L] `POST /agent/v1/assistant/chat` (SSE) | OK | `data: {"type":"tool","name":"task_list"…}` puis `{"type":"tool_result",…"ok":true,"preview":"{\"tasks\":[…Préparer la réunion projet…` |
| Assistant sans fournisseur IA : message clair + lien | `Assistant.tsx` | oui : `Assistant.ui.test.tsx`, `assistant.test.ts` | [TW] [TS] | OK | « no AI provider: the server message and a link to the settings » ; « route: … no provider is a clear 409 » |
| Parler à ses agents (sélecteur, fil, trace en direct) V4-39/40 | `AgentChat.tsx`, `chatModel.ts`, `server/agent/chat` | oui : `Assistant.ui.test.tsx`, `chatModel.test.ts`, `chat.test.ts`, `loop.test.ts`, `trace.test.ts` | [L] `POST /agent/v1/chat/agent-audit-bot` puis `chat_poll` | OK | `{"message":{"id":2,"from":"you","text":"salut agent"…}}` ; `chat_poll` => `{"messages":[{"message_id":2,"text":"salut agent"…}],"owner":"alice"}` |
| Version dans l'en-tête → Nouveautés | `Brand.tsx`, `whatsnew.ts`, `settings/WhatsNew.tsx` | oui : `whatsnew.test.ts`, `whatsnew.ui.test.tsx`, e2e `version.spec.ts` | [E2E] | OK | `✓ version.spec.ts:27 the header says which version this is, and it opens What's new` ; capture : badge `v4.7` |
| Tutoriel | `settings/Tutorial.tsx` | oui : `tutorial.ui.test.tsx` | [TW] + [AUD] | OK | [AUD] `/settings/user/tutorial heading="Welcome to Wavium" problems=[]` |
| Thème clair / sombre / système | `theme.ts` | non (pas de test du mode) | [AUD] `localStorage atrium.theme=dark` | OK | [AUD] `theme=dark bg=rgb(12, 14, 18)` (voir aussi le KO Mail en sombre) |
| Animations Vif / Calme, réduction des mouvements | `theme.ts`, `ui.css` | oui : `motion.ui.test.tsx` | [TW] | OK | 4 tests passés (« Animations: Calm marks the page… ») |
| Logo (W intégré ou logo perso) | `Brand.tsx` | oui : `brand.ui.test.tsx` | [TW] | OK | 2 tests passés |
| Démo publique : bandeau, connexion en un clic, refus | `demo.ts`, `server/publicdemo.ts` | oui : `shell.ui.test.tsx`, `publicdemo.test.ts` | [TW] [TS] | OK | « public demo login: one click logs in as a shared account » ; « on: refuses what would lock others out » |
| Démarrage de session en parallèle (V4-44) | `core/web/sdk` | oui : `session.test.ts` | [TW] | OK | « the session calls go out together, not after cloud/user (V4-44) » |
| Limite d'envoi connue avant l'envoi (V4-1) | `core/web/sdk`, `server/limits.ts` | oui : `limits.test.ts` (sdk + serveur) | [TW] [TS] | OK | « files too big for the server are told apart before uploading (V4-1) » |
| Champs texte / zone de saisie du chat (V4-43) | `core/web/ui` | oui : `field.ui.test.tsx` | [TW] | OK | 6 tests passés |

### Réglages (`core/web/shell/settings`)

| Fonctionnalité | Emplacement | Test auto ? | Comment tester | Statut | Preuve |
| --- | --- | --- | --- | --- | --- |
| Profil | `settings/Profile.tsx` | non | [AUD] ouverture | partiel | `/settings/user heading="Profile" problems=[]` ; modification non testée |
| Sécurité (mots de passe d'app, sessions, 2FA) | `settings/Security.tsx`, `TwoFactor.tsx` | non (PHP stock) | [AUD] ouverture | partiel | `/settings/user/security heading="Security" problems=[]` ; actions non testées |
| Apparence : couleur d'accent et fond d'écran | `settings/Appearance.tsx` | oui : e2e `appearance.spec.ts` | [E2E] | OK | `✓ appearance.spec.ts:31 an accent colour and then a wallpaper, with no failed request` |
| Vos données : où est chaque donnée, tailles (V4-14) | `settings/YourData.tsx`, `server/agent/storage.ts` | oui : `yourdata.ui.test.tsx`, `storage.test.ts` | [L] `GET /agent/v1/storage` | OK | `{"uid":"alice","items":[{"id":"files","label":"Files",…"container":"/var/www/html/data/alice/files","host":{"kind":"path",…` |
| « Wavium est-il sûr ? » (comparatif, V4-15) | `settings/safety.ts` | oui : `yourdata.ui.test.tsx` | [TW] | OK | « safety chart: every tool answers every question, notes open on tap » |
| Partage (perso) | `settings/Extra.tsx` | non | [AUD] ouverture | partiel | `/settings/user/sharing heading="Sharing" problems=[]` |
| Notifications | `settings/Extra.tsx` | non | [AUD] ouverture | partiel | `/settings/user/notifications heading="Notifications" problems=[]` |
| Agents : créer, préréglages, matrice d'accès | `settings/Agents.tsx`, `agentsModel.ts`, `server/agent/owner.ts` | oui : `agentsModel.test.ts` | [L] `POST /agent/v1/owner/agents`, `PATCH …/access` | OK | `{"agent": {"uid": "agent-audit-bot",…"access": {"activity": {"read": "allowed",…` ; `notes:null` puis `notes_note_list` => `forbidden "No access to notes for alice"` |
| Agents : jetons, dernière utilisation, IP, révoquer (V4-9) | `settings/Agents.tsx`, `server/agent/auth.ts` | oui : `tokenuse.test.ts`, `auth.test.ts` | [L] `GET …/tokens`, `DELETE …/tokens/2` | OK | `[{"id":1,"name":"default","lastActivity":1796769182,…"lastIp":"172.31.0.1","lastUserAgent":"curl/8.14.1"}]` ; `{"revoked":true}` |
| Agents : bouton « tester le webhook » (V4-8) | `settings/Agents.tsx`, `server/agent/events.ts` | oui : `webhooktest.test.ts`, `netguard.test.ts` | [L] `POST …/webhook-test` | OK | `{"ok":false,…"message":"No webhook URL is set for this agent."}` ; URL interne refusée : `"The webhook URL points to an internal address (127.0.0.1)…"` |
| Agents : heures calmes (V4-11) | `settings/Agents.tsx`, `server/agent/access.ts` | oui : `quiet.test.ts` | [L] `PATCH` `quiet` | OK | `"quiet":{"from":"22:00","to":"07:00","tz":"UTC"}` (l'UI envoie le fuseau ; l'API sans `tz` prend UTC) |
| Agents : mettre en pause | `server/agent/owner.ts` | oui : `chat.test.ts`, `assistant.test.ts` | [L] `PATCH {"paused":true}` puis un outil | OK | `task_list` => `{"error":{"code":"forbidden","reason":"paused","message":"This agent is paused by its owner"}}` |
| Guides de connexion (Claude Code, Desktop, Cursor, Codex, REST) | `settings/Agents.tsx` | oui : `connectGuides.test.ts` | [TW] + [L] | OK | 7 tests passés ; la création renvoie `connect.snippets` (`claudeCode`, `mcpJson`, `codex`, `curl`) |
| Activité des agents : chronologie, approuver, lien profond | `settings/AgentActivity.tsx`, `server/agent/timeline.ts` | oui : `AgentActivity.ui.test.tsx`, `timeline.test.ts` | [L] `GET /agent/v1/owner/activity` | OK | `{"items":[{"kind":"action",…"tool":"messages_mark_read"…` |
| Actions des agents : journal et Annuler | `settings/AgentActions.tsx`, `server/agent/journal.ts` | oui : `AgentActions.ui.test.tsx`, `journal.test.ts` | [L] `POST …/actions/<id>/undo` sur `task_complete` | OK | `"undone_at":"2026-12-08T22:33:23Z","undo_error":null` puis `task_get` => `"done":false` |
| Connecter un agent (écran de consentement OAuth) | `settings/AgentConnect.tsx`, `server/agent/oauth.ts` | oui : `AgentConnect.ui.test.tsx`, `oauth-layer.test.ts` | [TW] [TS] | OK | « allow binds the chosen agent » ; « connect, call MCP as that agent… » |
| Fournisseurs IA : ajouter, tester, défaut, supprimer | `settings/Ai.tsx`, `aiModel.ts`, `server/agent/ai.ts` | oui : `Ai.ui.test.tsx`, `aiModel.test.ts`, `ai.test.ts`, e2e `ai-settings.spec.ts` | [E2E] + [L] | OK | `✓ ai-settings.spec.ts:21 add a mock provider, test it, make it the default, delete it` ; [L] `POST /agent/v1/ai/test` => `{"ok":true,"models":["mock-1"]}` |
| Fournisseurs IA : une ligne par agent à qui parler | `settings/Ai.tsx` | oui : `Ai.ui.test.tsx` | [TW] | OK | « an agent you can talk to gets a row here, and the button opens the panel on it » |
| Quitter Google (Gmail, import .ics/.vcf, abonnement) | `settings/Google.tsx`, `importers.ts` | oui : `google.ui.test.tsx`, `importers.test.ts` | [TW] + [AUD] | OK | « import: PUT with If-None-Match, an existing item is skipped (412), never overwritten » ; `/settings/user/move-from-google … problems=[]` |
| Admin : connexion Google (URI de redirection, client) | `settings/Google.tsx` | oui : `google.ui.test.tsx` | [TW] + [AUD] | OK | « Google sign-in admin: redirect URI shown, client saved » ; `/settings/admin/google heading="Google sign-in" problems=[]` |
| Admin : comptes (utilisateurs) | `settings/Users.tsx` | non | [AUD] ouverture | partiel | `/settings/users heading="Accounts" problems=[]` |
| Admin : applications | `settings/Apps.tsx` | non | [AUD] ouverture | partiel | `/settings/apps heading="Apps" problems=[]` |
| Admin : autres pages (Vue d'ensemble, Paramètres de base, Partage, Thème, Sécurité, Groupware, Préréglages, Délégation, Activité) | `settings/Admin.tsx`, `Extra.tsx` | non | [AUD] ouverture des 9 pages | partiel | les 9 pages : `heading=…` attendu et `problems=[]` (aucune erreur JS, aucun 5xx) ; réglages non modifiés |

### Mail (UI `apps/mail/web`)

| Fonctionnalité | Emplacement | Test auto ? | Comment tester | Statut | Preuve |
| --- | --- | --- | --- | --- | --- |
| Liste, filtre Curated par défaut, filtre mémorisé (V4-23) | `index.tsx`, `labels.ts` | oui : `mail.ui.test.tsx`, `labels.test.ts`, e2e `mail.spec.ts:75` | [TW] + [E2E] | OK | « the filter chosen last time is the one Mail opens on (V4-23) » ; `✓ mail.spec.ts:75 mail is there the minute the account is connected, under Curated` |
| Un filtre qui cache tout le dit et propose « See all mail » | `index.tsx` | oui : `mail.ui.test.tsx` | [TW] | OK | « a filter that hides everything says so, and offers the way out (V4-23) » |
| Favoris (par le drapeau, sans dossier Starred) | `labels.ts` | oui : `mail.ui.test.tsx`, e2e `mail.spec.ts:145` | [E2E-R] | OK | `✓ mail.spec.ts:145 Favorites lists starred mail…` (1er échec causé par l'audit : j'avais étoilé un autre mail ; relancé après remise en état) |
| Ouvrir un mail l'affiche et le marque lu | `Thread.tsx` | oui : `mail.ui.test.tsx`, e2e `mail.spec.ts:122` | [E2E-R] | OK | `✓ mail.spec.ts:122 opening a mail shows its text and marks it read (26.6s)` |
| Écrire et envoyer (boîte d'envoi) | `Compose.tsx`, `api.ts` | oui : `mail.ui.test.tsx`, e2e `mail.spec.ts:189` | [E2E-R] + [L] `POST /apps/mail/api/outbox` puis `/outbox/3` | OK | `{"status":"success","data":"Message sent"}` ; `✓ mail.spec.ts:189 a mail sent to yourself lands in Sent and comes back in the Inbox` |
| Brouillons | `Compose.tsx` | oui : `mail.ui.test.tsx` | [TW] | OK | « save draft sends the fields to the draft endpoint » |
| Mise en forme (HTML + texte), collage nettoyé | `RichText.tsx` | oui : `richtext.test.ts`, `mail.ui.test.tsx` | [TW] | OK | « disguised script links, data URLs and dangerous elements are dropped » |
| Suggérer une réponse (IA), rien n'est envoyé | `index.tsx`, `server/agent/reply` | oui : `mail.ui.test.tsx`, `reply.test.ts` | [L] `POST /agent/v1/reply/suggest` | OK | `{"draft_key":"",…"subject":"Re: Dîner samedi ?",…"body":"mock: <thread>…` + `"sent":false` |
| Supprimer = Corbeille + Annuler | `index.tsx`, `server/agent/mailundo` | oui : `mail.ui.test.tsx`, `undo.test.ts`, `PendingOpsTest.php` | [TW] [TS] (pas d'essai réel : règle « jamais supprimer un mail », refusé par le garde-fou de l'audit) | OK | « delete moves to Trash with Undo; Undo syncs Trash and puts the mail back » ; « the mail in Trash goes back to its folder » |
| Destinataires suggérés depuis Contacts | `AddressField.tsx` | oui : `mail.ui.test.tsx`, `address.test.ts` | [TW] | OK | « To suggests contacts after two letters… » |
| Conversation (fil) | `Thread.tsx` | oui : `mail.ui.test.tsx` | [TW] + [L] `mail_thread_get` | OK | `{"thread_key":"1:t:84fe…","messages":[{…` |
| Reporter (snooze) | `Snooze.tsx` | oui : `mail.ui.test.tsx`, `snooze.test.ts` | [TW] | OK | « snooze: the first time creates the Snoozed folder, then snoozes the mail » |
| Étiquettes et leurs couleurs (V4-35) | `Tags.tsx`, `tagcolor` | oui : `mail.ui.test.tsx`, `tagcolor.test.ts`, `TagColorTest.php` | [TW] [TP] | OK | « tags: chips in the list; Tags… adds one, creates a new one » ; « style.css paints each of the five » |
| ✅ traité (V4-41) | `index.tsx` | oui : `mail.ui.test.tsx`, `DoneTagTest.php`, `tagwrite.test.ts` | [TW] [TP] + [L] | OK | « ✅: one press marks a mail done, a second one takes it back » ; [L] `mail_message_tag add done` => `"tags":["important","done"]` |
| Un dossier se synchronise à l'ouverture (V4-17) | `index.tsx`, `sync` | oui : `mail.ui.test.tsx`, `sync.test.ts`, e2e `mail.spec.ts:174` | [E2E-R] | OK | `✓ mail.spec.ts:174 every folder opens and lists what is in it` |
| Boîte unifiée = dossier du compte | `index.tsx` | oui : e2e `mail.spec.ts:105` | [E2E] puis [E2E-R] ×2 | partiel | même courrier, même ordre ; le test e2e échoue 2 fois sur 3 : il compare le texte brut des lignes, qui diffère par les puces de catégorie chargées après coup (`- Personal`) ou par l'heure relative (`- il y a 16 minutes` / `+ il y a 17 minutes`). Voir AUDIT-KO-3 |
| Recherche puis archiver depuis la liste | `index.tsx`, `labels.ts` | oui : e2e `mail.spec.ts:220` | [E2E-R] | KO | recherche OK ; après « Archive message », la vue `/apps/mail/view/archive` affiche « This folder is empty » pendant 90 s alors que la barre latérale compte `Archive 1` (capture de la trace) : `Error: Test e2e 1796770088069 is in Archive … toBeVisible`. Ouvert plus tard, la vue liste bien le mail. Voir AUDIT-KO-2 |
| Ajouter un compte mail (fournisseurs connus, mot de passe d'app, Gmail OAuth) | `Account.tsx`, `providers.ts` | oui : `account.ui.test.tsx`, `providers.test.ts`, e2e `mail.spec.ts:75` | [TW] + [E2E] | OK | 10 tests `account.ui.test.tsx` ; `✓ mail.spec.ts:75` (compte chloe connecté) |
| Modifier un compte : mots de passe et connexion Google gardés | `Account.tsx` | oui : `account.ui.test.tsx` | [TW] | OK | « editing an account: blank passwords are kept, a Google sign-in stays a Google sign-in » |
| Règles de classement : aperçu, créer, appliquer, tous mes comptes | `Rules.tsx`, `server/agent/rules` | oui : `rules.ui.test.tsx`, `rules.test.ts` | [L] `POST /agent/v1/rules/preview`, `/rules`, `/rules/1/apply` | OK | `{"scanned":8,"count":1,…"Votre facture de novembre est disponible"…}` ; `{"applied":1}` ; Archive (après sync) : `['Votre facture de novembre est disponible']` |
| Règles : l'IA propose une règle depuis une phrase | `Rules.tsx`, `server/agent/rules` | oui : `rules.ui.test.tsx`, `rules.test.ts` | [TS] [TW] ; essai réel avec le mock | OK | tests : « the AI proposes, the rule is checked and not saved » ; [L] avec le mock : `"The AI could not turn this into a rule (A rule needs at least one condition (when))…"` (le mock ne sait pas écrire de règle : attendu) |
| Page d'état du tri : on/off, raison, dossiers, rattrapage, « Run now » | `Status.tsx` | oui : `status.ui.test.tsx`, `TriageRunNowTest.php` | [TW] [TP] + [L] | OK | 13 tests `status.ui.test.tsx` ; [L] alice : `{"message":"Logged in account must be an admin"}` ; admin : `{"ran":true,"reason":null,"queued":11,"classified":11,…}` |
| « Où va votre courrier » (diagramme par adresse, V4-16) | `MailFlow.tsx`, `flow.ts` | oui : `flow.test.ts` | [TW] | OK | 5 tests passés |
| Se désabonner (un clic, page web, mailto) | `Unsubscribe.tsx` | oui : `unsubscribe.ui.test.tsx` | [TW] | OK | 4 tests passés |
| « Trouver des dates… » → événement ou tâche | `Extract.tsx`, `server/agent/extract` | oui : `extract.ui.test.tsx`, `extract.test.ts` | [L] `POST /agent/v1/extract` | OK | tests passés ; [L] avec le mock : `{"events":[],"tasks":[],"source":{…"subject":"Réunion projet jeudi 14h"…}}` (le mock ne trouve pas de date : attendu) |
| « Pourquoi ce mail est ici ? » + « Erreur ? » (V4-10) | `why`, `server/agent/mailcorrect` | oui : `why.test.ts`, `mailcorrect.test.ts` | [L] `POST /agent/v1/mail/triage-correct` | OK | `{"corrected":true,"sender":"factures@energie.example.com","remembered":true}` puis catégorie relue `admin` ; capture : « Why is this here? In Curated: it is Personal (50% sure)… Wrong? » |
| Alerte d'expéditeur trompeur (« Sender mismatch ») | `spoof.ts` | oui : `spoof.test.ts` | [TW] + capture | OK | 18 tests passés ; capture : puce `Sender mismatch` sur « URGENT : votre compte sera suspendu » |
| Catégories (puces, `etudes`) | `categories`, `server/agent/mail` | oui : `categories.test.ts` (web + serveur) | [TW] [TS] | OK | « names Studies, so the etudes category is readable » |
| **Lire un mail HTML en thème sombre** | `index.tsx` (`MailBody`, iframe `srcDoc`) | non | [AUD] thème sombre, mail démo seedé + mail HTML envoyé par l'audit | **KO** | le corps du mail est dans un cadre **blanc** et le texte est **clair** : mail démo « Dîner samedi ? » `P color=rgb(225, 226, 232)` sur fond blanc (contraste ≈ 1,3:1, illisible, capture) ; seul un texte avec sa propre couleur sombre (`color:#222222`, `<font color="#000000">`) se lit. En clair, le même mail est lisible (capture `mail-reading.png`). Voir AUDIT-KO-1 |
| Ligne de la liste : icône sur la première lettre de l'objet | `index.tsx` (`MessageRow`), `style.css` | non | captures e2e (1280 px, clair et sombre) | KO | sur chaque ligne une icône de la rangée de boutons (3e, après l'étoile et ✓) recouvre la 1re lettre de l'objet : « ₪îner samedi ? », « ₪éunion projet jeudi 14h », « ₪ette semaine… » (captures `mail-reading.png`, `audit-dark-*.png`). Voir AUDIT-KO-4 |

### Mail : backend Atrium (`apps/mail/lib`)

| Fonctionnalité | Emplacement | Test auto ? | Comment tester | Statut | Preuve |
| --- | --- | --- | --- | --- | --- |
| Tri par l'IA (questions `mail-v3`) | `Service/Triage/TriageService.php`, `questions.json`, `server/ai/triage.ts` | oui : `TriageServiceTest.php` (29), `TriageAiBackendTest.php`, `triage.test.ts` | [TP] [TS] + [L] « Run now » | OK | `"queued":11,"classified":11` puis `categories: [{'category': 'personal', 'count': 8}]` (le mock répond toujours pareil) |
| Tri à l'arrivée d'un mail | `ClassifyOnArrival` | oui : `ClassifyOnArrivalTest.php`, `arrival.test.ts` | [TP] [TS] | OK | `OK (106 tests…)` ; « classified live mail -> mail.received… » |
| Tri activé dès qu'un fournisseur d'instance est ajouté (V4-26) | `server/agent/ai.ts`, `AtriumAgentController` | oui : `ai.test.ts` | [L] avant/après ajout du mock | OK | avant : `"enabled":false,"choiceMade":false` ; après `POST /agent/v1/ai/providers` (instance) : `"enabled":true` |
| Dossiers choisis pour le tri, rattrapage borné (V4-28) | `TriageService.php`, `Status.tsx` | oui : `status.ui.test.tsx`, `TriageServiceTest.php` | [TW] [TP] | OK | « an older question set: the count, the cost and one bounded catch-up » |
| Route interne de tri (PHP → Bun → IA, petit modèle) | `server/ai/triage-route.ts` | oui : `triage-route.test.ts`, `triage-stack.test.ts` | [TS] + [L] (« Run now » passe par elle) | OK | « 200: decisions as the owner, small model for triage… » ; `ATRIUM_SERVER_URL … declared, and names a service of the stack` |
| Copie locale de chaque mail, jamais supprimée | `apps/mail/lib` (kept mail) | oui : `KeptMailTest.php` (11) | [TP] | OK | `testVanishedMailWithoutOtherCopyIsKeptAndMarked`, `testDeleteAllKeepsWhatIsOnlyInAtrium` dans `OK (106 tests, 450 assertions)` |
| Opérations en attente (serveur mail injoignable) | `apps/mail/lib` (pending ops) | oui : `PendingOpsTest.php` (16) | [TP] | OK | `testDeleteWhileOfflineMovesToTrashInAtriumAndQueuesIt`, `testJobSendsQueuedMovesAndFlagsAndKeepsFailedOnes` |
| Lecture depuis la base d'abord, corps rattrapés | `apps/mail/lib` | oui : `DbFirstReadTest.php`, `ReaderBackfillTest.php` | [TP] | OK | dans `OK (106 tests…)` |
| Pièces jointes conservées | `LocalAttachmentsController.php` | oui : `StoredAttachmentsTest.php`, `mail.test.ts` | [TP] [TS] | OK | « attachment meta and text paging helpers » ; pas d'essai réel (aucun mail démo n'a de pièce jointe) |
| Compte Gmail disparu côté serveur | `apps/mail/lib` | oui : `GmailGoneTest.php` | [TP] | OK | dans `OK (106 tests…)` |
| API liste du tri (puces de la liste) | `TriageController.php` | oui : `TriageListControllerTest.php` | [TP] + [L] | OK | requêtes `GET /apps/mail/api/triage/messages?ids=23` vues dans [AUD] |

### Calendrier (`apps/calendar/web`)

| Fonctionnalité | Emplacement | Test auto ? | Comment tester | Statut | Preuve |
| --- | --- | --- | --- | --- | --- |
| Agenda avec les données démo | `apps/calendar/web` | oui : e2e `smoke.spec.ts` | [E2E] | OK | `✓ smoke.spec.ts:53 log in, then Mail, Calendar and Files show the demo data` |
| Lien d'événement classique (et occurrence d'une série) | `extras` | oui : `calendar.ui.test.tsx`, `extras.test.ts` | [TW] | OK | « a classic event link resolves to the stored event » |
| Inviter, répondre à une invitation | `calendar.ui` | oui : `calendar.ui.test.tsx`, `extras.test.ts` | [TW] | OK | « inviting a guest makes me the organizer… », « an invitation from someone else: read-only, and my answer is saved » |
| S'abonner à un agenda par URL | `calendar.ui` | oui : `calendar.ui.test.tsx` | [TW] | OK | « subscribe to a calendar by URL » |
| Pages de rendez-vous | `calendar.ui` | oui : `calendar.ui.test.tsx` | [TW] | OK | « appointment pages: listed, created with weekly hours, deleted » |

### Contacts (`apps/contacts/web`)

| Fonctionnalité | Emplacement | Test auto ? | Comment tester | Statut | Preuve |
| --- | --- | --- | --- | --- | --- |
| App Contacts (liste, fiche, édition) | `apps/contacts/web` | non (aucun test unitaire) ; e2e `apps.spec.ts` ouvre l'app | [E2E] | partiel | `✓ apps.spec.ts:44 every app opens…` ; création / édition dans l'UI non testées (testées côté agent, voir plus bas) |
| Numéro de téléphone → nom (Messages, V4-6) | `server/agent/messages` | oui : `messages.test.ts` | [TS] | OK | « sync copies conversations and messages, named after Contacts » |

### Tâches (`apps/tasks/web`)

| Fonctionnalité | Emplacement | Test auto ? | Comment tester | Statut | Preuve |
| --- | --- | --- | --- | --- | --- |
| Ajouter et cocher une tâche | `apps/tasks/web` | oui : e2e `doing.spec.ts` | [E2E] | OK | `✓ doing.spec.ts:54 a task added now can be ticked, and stays ticked` |
| Tâches répétées | `recur` | oui : `tasks.ui.test.tsx`, `recur.test.ts` | [TW] | OK | « ticking a repeating task moves its dates to the next occurrence and keeps it open » |
| Ordre, monter / descendre | `tasks.ui` | oui : `tasks.ui.test.tsx` | [TW] | OK | « detail: repeat select and move up / down » |
| Partager une liste | `tasks.ui` | oui : `tasks.ui.test.tsx` | [TW] | OK | « share a list: current shares, add someone, change access, remove » |

### Notes, Fichiers, Activité, Daily Todo, Tableau de bord

| Fonctionnalité | Emplacement | Test auto ? | Comment tester | Statut | Preuve |
| --- | --- | --- | --- | --- | --- |
| Notes : une note écrite reste après rechargement | `apps/notes/web` | oui : e2e `doing.spec.ts` | [E2E] | OK | `✓ doing.spec.ts:34 a note written now is still there after a reload` |
| Notes : rendu Markdown (liens, images) | `apps/notes/web` | oui : `markdown.test.ts` | [TW] | OK | 14 tests passés |
| Fichiers : un fichier déposé est listé après rechargement | `apps/files/web` | oui : e2e `doing.spec.ts` | [E2E] | OK | `✓ doing.spec.ts:83 a file put in Files is listed, and still there after a reload` |
| Activité : l'app s'ouvre | `apps/activity/web` | non ; e2e `apps.spec.ts` | [E2E] | partiel | `✓ apps.spec.ts:44 every app opens…` ; filtres non testés dans l'UI |
| Daily Todo : journée, routines, report, corbeille, bascule de jour | `apps/daily_todo` | oui : `apps/daily_todo/tests/run-*.php` | [TD] + [L] outils `todo_*` | OK | 136 `PASS` ; [L] `todo_item_postpone` => `{"item_id":7,"trash_id":1,"comes_back_on":"2026-12-09"}` |
| Tableau de bord « Aujourd'hui » (résumé du jour) | `apps/dashboard/web`, `server/agent/digest` | oui : `today.ui.test.tsx`, `digest.test.ts` | [L] `GET /agent/v1/digest` | OK | `"headline":"7 mails need a reply · 1 event, the first at 10:30 · 4 things on today's list · 2 texts need a reply"` |
| Résumé du matin : réglages, notification, résumé IA | `server/agent/digest` | oui : `today.ui.test.tsx`, `digest.test.ts` | [L] `GET /agent/v1/digest/settings`, `POST …/refresh` | OK | `{"enabled":false,"time":"07:30","notify":false,"ai":false}` ; « service > AI summary when on: task summary, user language… » |
| Toutes les apps s'ouvrent (bureau et téléphone), compte neuf guidé | e2e | oui : `apps.spec.ts`, `newcomer.spec.ts` | [E2E] + [E2E-R] | OK | `✓ apps.spec.ts:44 (1.2m)` ; `✓ newcomer.spec.ts:50 (1.4m)` et `✓ newcomer.spec.ts:86` avec `--timeout=300000` (voir Outillage) |

### Messages (SMS / RCS, `apps/messages/web`, `server/agent/messages`)

| Fonctionnalité | Emplacement | Test auto ? | Comment tester | Statut | Preuve |
| --- | --- | --- | --- | --- | --- |
| Lier le téléphone (QR) | `apps/messages/web`, `server/agent/messages` | oui : `messages.ui.test.tsx`, `util.test.ts`, `messages.test.ts` | [L] `POST /agent/v1/messages/link/qr` (téléphone factice du sidecar) | OK | `{"qr":"https://support.google.com/messages/?p=web_computer#?c=FAKE-WAVIUM-PAIRING"}` puis `"state":"connected","phone":"Pixel (fake)"` |
| Lier via le compte Google | `server/agent/messages` | oui : `messages.test.ts` | [TS] | OK | « Google account pairing: needs the Google cookies, drops odd ones » |
| Conversations, fil, copie conservée | idem | oui : `messages.ui.test.tsx`, `messages.test.ts` | [L] `POST …/sync`, `GET …/conversations` | OK | `{"conversations":3,"messages":4}` ; `{"conversations":[{"id":"c1","name":"Maman",…` |
| Envoyer un SMS/RCS | idem | oui : `messages.ui.test.tsx`, e2e `apps.spec.ts:80` | [E2E] + [L] `POST …/send` | OK | `{"message_id":"tmp:01M9BWM00GWZZ6C881SRTNVD7S","status":"sending"}` ; `✓ apps.spec.ts:80 Messages: link the (fake) phone, read and answer a text` |
| Recherche dans les messages | idem | oui : `messages.test.ts` | [L] `messages_search` | OK | `{"results":[{"message_id":"c1-2",…"text":"Super, je fais un gâteau"…` |
| Bandeau « téléphone hors ligne », « non configuré » | `apps/messages/web` | oui : `messages.ui.test.tsx` | [TW] | OK | « phone offline: a banner says since when » ; « not set up on the server: says so… » |
| Sidecar Google Messages (Go) | `services/gmessages` | oui mais hors `make test` (`api_test.go`) | non lancé (pas de chaîne Go dans les cibles make) ; mode factice utilisé en réel | partiel | le sidecar factice répond (appairage, sync, envoi ci-dessus) ; tests Go non exécutés |

### Couche agents (`server/agent`)

| Fonctionnalité | Emplacement | Test auto ? | Comment tester | Statut | Preuve |
| --- | --- | --- | --- | --- | --- |
| Point MCP (`/agent/mcp`) : initialize, liste des outils | `mcp.ts` | oui : `layer.test.ts` (« mcp: initialize, notifications, tool errors ») | [L] `tools/list` | OK | `79` outils listés (de `agent_whoami` à `chat_say`) |
| API REST des outils + OpenAPI | `index.ts`, `openapi.ts` | oui : `layer.test.ts` | [L] `POST /agent/v1/tools/agent_whoami`, `GET /agent/v1/openapi.json` | OK | `{"uid":"agent-audit-bot","display_name":"audit-bot","owner":"alice",…` ; OpenAPI : un chemin par outil |
| Jetons d'agent, révocation prise en compte | `auth.ts` | oui : `auth.test.ts`, `tokenuse.test.ts` | [TS] + [L] | OK | « revoked elsewhere: refused as soon as the fingerprint changes » |
| OAuth 2.1 pour clients MCP (découverte, enregistrement, PKCE, rafraîchissement, révocation) | `oauth.ts` | oui : `oauth.test.ts` (11), `oauth-layer.test.ts` | [L] 401 + métadonnées | OK | `HTTP/1.1 401 … WWW-Authenticate: Bearer realm="atrium", resource_metadata="http://localhost:8093/.well-known/oauth-protected-resource/agent/mcp"` ; `{"issuer":"http://localhost:8093","authorization_endpoint":…/agent/oauth/authorize"…` |
| Comptes agents côté PHP (création, connexion par mot de passe bloquée, portées) | `lib/private/Agent`, `lib/private/Authentication/Scope` | oui : `AgentManagerTest.php`, `AgentLoginBlockCommandTest.php`, `Scope*Test.php`, `ScopeMiddlewareTest.php`, `ToolRegistryTest.php` | [TP] | OK | `OK (130 tests, 374 assertions)` |
| Modes d'accès par app (lire / écrire / envoyer / supprimer / partager ; permis / approbation / non) | `access.ts` | oui : `layer.test.ts` (« modes: write implies read… ») | [L] retrait de `notes` | OK | `notes_note_list` => `{"error":{"code":"forbidden","message":"No access to notes for alice"}}` |
| `mail_send` demande l'approbation ; approuver exécute la charge figée | `approvals.ts`, `mail/write.ts` | oui : `layer.test.ts`, `mail.test.ts` | [L] `mail_send` puis `POST /agent/v1/owner/approvals/<id>/approve` | OK | `{"status":"pending_approval","request_id":"apr_01M9BWGPJWN4V8ZY4D3KCR2TJJ",…}` → `"status":"executed"` → boîte de bob : `12 Audit test v2 alice@atrium.test` |
| Approbations : lister, détailler, refuser, annuler, expirer | `approvals.ts` | oui : `layer.test.ts`, `Assistant.ui.test.tsx` (« rejecting an approval »), `AgentActivity.ui.test.tsx` | [L] `approvals_get` ; refuser/annuler non essayés en réel (garde-fou de l'audit) | OK | `approvals_get` => `{"request_id":"apr_01M9…","tool":"mail_send","status":"pending","summary":"Send \"Audit test v2\" to bob@atrium.test"…` |
| Événements `events_since` (curseur, `mail.received`, `approval.*`) | `events.ts` | oui : `layer.test.ts`, `arrival.test.ts` | [L] `events_since {"cursor":"c_000000"}` | OK | `('mail.received', …) ×7, ('approval.approved', …), ('approval.executed', …)`, `next_cursor c_000009` |
| Sonnette (webhook signé), refus des adresses internes | `events.ts`, `netguard.ts` | oui : `layer.test.ts`, `netguard.test.ts`, `webhooktest.test.ts` | [TS] + [L] | OK | « doorbell: signed body, coalesced, 401 recorded and not retried » ; refus `127.0.0.1` en réel |
| Flux agenda et rappels (événements) | `calendar/feed.ts` | oui : `calendar.test.ts` | [TS] | OK | « reminders: events starting and timed tasks due within 15 min, once… » |
| Outils mail : comptes, liste, lecture, fil, mise à jour (lu, étoile, dossier) | `mail/read.ts`, `mail/write.ts` | oui : `mail.test.ts` (15) | [L] | OK | `mail_message_update {"starred":true,"seen":true}` => `{"updated":true}` ; `mail_message_list` => 8 messages avec `classification` |
| `mail_message_tag` (5 mots + ✅, filtres `tag` / `done`, refus) | `mail/tags.ts`, `mail/write.ts` | oui : `tags.test.ts` (14), `tagwrite.test.ts` (15) | [L] | OK | `add important` => `"tags":["important"]` ; `{"done":true}` liste le mail ; `bogus` => `invalid_input … must be one of "spam", "promo", "important", "urgent", "etudes", "done"` |
| `mail_message_delete` (approbation, vers la Corbeille) | `mail/write.ts` | oui : `journal.test.ts` ; Corbeille : `undo.test.ts`, `PendingOpsTest.php` | [TS] [TP] ; pas d'essai réel (règle « jamais supprimer un mail ») | OK | tests passés ; essai réel refusé par le garde-fou de l'audit |
| Brouillons agent : créer, lire, modifier, lister | `mail/write.ts` | oui : `mail.test.ts` | [L] | OK | `mail_draft_create` => `{"draft_key":"1:d:1",…"created_by_agent":true` ; `mail_draft_update` => `"subject":"Audit test v2"` |
| `mail_attachment_get` | `mail/read.ts` | oui : `mail.test.ts` | [TS] | OK | « attachment meta and text paging helpers » (aucune pièce jointe dans la démo) |
| `mail_reply_suggest` (brouillon, rien envoyé) | `reply` | oui : `reply.test.ts` | [L] | OK | `{"draft_key":"1:d:2",…"subject":"Re: Dîner samedi ?","to":[{"name":"Bob Durand"…` |
| `mail_unsubscribe_info` / `mail_unsubscribe` (approbation) | `unsubscribe` | oui : `unsubscribe.test.ts` | [L] info seulement | OK | `{"one_click":true,"has_web_link":true,"has_mailto":false,"advice":null}` ; « unsubscribe needs the owner's approval and freezes the link » |
| `mail_extract_dates` | `extract` | oui : `extract.test.ts` | [L] | OK | réponse valide (`events: [], tasks: []` avec le mock) |
| Outils Daily Todo | `todo` | oui : `todo.test.ts` | [L] | OK | `todo_item_create` => `{"item_id":7,"created":true}` ; `rename`, `complete`, `move`, `postpone`, `restore` => OK |
| Outils Contacts (suppression avec copie 30 jours, restauration) | `contacts` | oui : `contacts.test.ts`, `AtriumContactMapperTest.php` | [L] create / get / update / deleted | OK | `contacts_contact_update` => `"org":"Audit Org"` ; suppression/restauration : tests seulement |
| Outils Notes | `notes` | oui : `notes.test.ts` | [L] | OK | `notes_note_update {"append":" more"}` => `"content":"hello\n more"` |
| Outils Activité | `activity` | oui : `notes.test.ts` (« activity: read only… ») | [L] | OK | `activity_list` => `{"activities":[{"activity_id":32,…"app":"files"…` |
| Outils Agenda | `calendar` | oui : `calendar.test.ts`, `AtriumAgentCalendarTest.php` | [L] | OK | `calendar_event_update {"location":"Salle A"}` => `"location":"Salle A"` |
| Outils Tâches | `calendar` | oui : `calendar.test.ts` | [L] | OK | `task_complete` => `{"done":true,"completed_at":"2026-12-08T22:32:32Z"}` |
| Outils Fichiers (liste, recherche, lecture, écriture, dossier, déplacer, partages) | `files` | oui : `files.test.ts`, `AtriumFilesPathTest.php` | [L] | OK | `files_write` => `"created":true` ; `files_move` => `"path":"/AuditDir/audit.txt"` ; `files_search` trouve le fichier |
| Outil `search` (toutes les apps lisibles) | `search` | oui : `search.test.ts` | [L] | OK | voir ligne Recherche globale |
| Outils Messages (code à usage unique caché, envoi = approbation) | `messages` | oui : `messages.test.ts` | [L] | OK | agent : `[one-time code hidden from agents]` ; propriétaire : `Your code is 482913. Never share it.` |
| Annuler une suppression de mail (undo-delete) | `mailundo` | oui : `undo.test.ts` | [TS] | OK | « the mail in Trash goes back to its folder » |

### Couche IA (`server/ai`)

| Fonctionnalité | Emplacement | Test auto ? | Comment tester | Statut | Preuve |
| --- | --- | --- | --- | --- | --- |
| Fournisseur Anthropic (modèles actuels, thinking, outils) | `anthropic.ts` | oui : `anthropic.test.ts` (17) | [TS] (aucune vraie clé : règle A2) | OK | « current Claude: thinking blocks come back in replay… » |
| Fournisseur OpenAI | `openai.ts` | oui : `openai.test.ts` (12) | [TS] | OK | « openai: complete with text, wire format of the request » |
| Fournisseur Mistral | `openai.ts` | oui : `openai.test.ts` | [TS] | OK | « mistral: own base URL, max_tokens, no stream_options » |
| Fournisseur compatible OpenAI | `openai.ts` | oui : `openai.test.ts` | [TS] | OK | « openai-compatible: custom base URL and headers… » |
| Fournisseur Ollama (local) | `openai.ts` | oui : `openai.test.ts` | [TS] | OK | « ollama: no key needed, default base URL… » |
| Fournisseur mock (dev) | `mock.ts` | oui : `index.test.ts`, `acceptance.test.ts` | [L] | OK | `{"ok":true,"models":["mock-1"]}` ; outil appelé via `mock-tool:` dans l'assistant |
| Fournisseur démo (démo publique) | `demo.ts` | oui : `demo.test.ts` | [TS] | OK | « assistant answers in the language the person writes in (V4-1) » |
| Routage par tâche (petit modèle pour le tri, V4-19) | `routing.ts` | oui : `routing.test.ts` (13) | [TS] | OK | « tiers: triage is small, the rest (and unknown tasks) large » |
| Budgets : plafonds, pauses sur erreur, coûts | `budget.ts`, `usage-store.ts` | oui : `budget.test.ts` (18), `usage.test.ts` | [TS] + [L] `spent` dans l'état du tri | OK | « caps > daily cost cap for one task: refused before the call… » |
| Clés chiffrées, jamais renvoyées ; fournisseurs perso vers adresses internes refusés | `settings.ts` | oui : `settings.test.ts` (12) | [TS] + [L] | OK | réponse de création : `"hasKey":false,"keyHint":null` (aucune clé renvoyée) ; « personal providers may not point to internal addresses » |
| Erreurs normalisées, flux SSE, délais | `errors.ts`, `sse.ts`, `http.ts` | oui : `index.test.ts`, `sse.test.ts`, `acceptance.test.ts` | [TS] | OK | « criterion 5: key only in headers; never in url, body, or an error echoing it » |

### Serveur Bun et compatibilité des clients Nextcloud (ADR 0008)

| Fonctionnalité | Emplacement | Test auto ? | Comment tester | Statut | Preuve |
| --- | --- | --- | --- | --- | --- |
| Règles d'URL (DAV, PHP, statique, refus, pages React) | `server/routes.ts` | oui : `routes.test.ts` | [TS] | OK | 6 tests passés |
| PHP-FPM via FastCGI | `server/fastcgi.ts`, `php.ts` | oui : `fastcgi.test.ts` | [TS] + [L] | OK | toutes les requêtes PHP de l'audit ont répondu |
| Gros envois (tampon disque, limites) | `server/spool.ts`, `limits.ts` | oui : `spool.test.ts`, `limits.test.ts` | [TS] | OK | 11 tests passés ; 1 sauté (« a 2.5 GB chunked upload does not fill the memory ») |
| WebDAV fichiers | `remote.php/dav` | non (Atrium) | [L] `PROPFIND`, `PUT`, `GET` | OK | `webdav propfind => 207` ; `webdav put/get => 201 raspberrypi` |
| CalDAV / CardDAV / `.well-known` | `remote.php/dav` | non | [L] | OK | `caldav propfind => 207` ; `carddav propfind => 207` ; `well-known caldav => 301 http://localhost:8093/remote.php/dav/` |
| OCS (`cloud/user`, `capabilities`) | `ocs/` | non | [L] | OK | `{"ocs":{"meta":{"status":"ok","statuscode":200…},"data":{"enabled":true,"id":"alice",…` |
| Login flow v2 | `index.php/login/v2` | non | [L] `POST /index.php/login/v2` | partiel | `{"poll":{"token":"2RfO3NjT…","endpoint":"…` ; la suite du flux (connexion navigateur, poll) non testée |
| Login flow v1, OAuth2 Nextcloud | `core`, `apps/oauth2` | non | demande un vrai client (app mobile / bureau) | non vérifié | pas de client Nextcloud disponible dans le bac à sable de l'audit |
| Liens de partage publics | `apps/files_sharing`, `public.php` | non | [L] OCS share type 3 puis `/s/<token>` et `public.php/dav` | OK | `public link page => 200  public dav => raspberrypi 200` |

### Outillage

| Fonctionnalité | Emplacement | Test auto ? | Comment tester | Statut | Preuve |
| --- | --- | --- | --- | --- | --- |
| `make test-e2e` sur le Pi (V4-12) | `Makefile`, `tests/e2e` | c'est le test | [E2E] | KO | 1er passage : `11 passed, 2 failed` ; `newcomer.spec.ts:50` : `Test timeout of 90000ms exceeded` (2 fois sur 2 ; passe en 1.4m avec `--timeout=300000`) ; Chromium a laissé un `core.182` de 117 Mo dans `tests/e2e/` (ignoré par git, supprimé) ; `mail.spec.ts:105` instable (voir AUDIT-KO-3). Voir AUDIT-KO-5 |

## Left to do

- Les 4 lignes KO donnent 5 entrées dans `TASKS.md` (AUDIT-KO-1 à AUDIT-KO-5) : la ligne `make test-e2e` en donne deux (KO-3 test instable, KO-5 délai).
- Non testé en réel, par prudence ou parce que le garde-fou de l'audit l'a
  refusé : `mail_message_delete`, refuser / annuler une approbation,
  `mail_unsubscribe` (l'URL d'un clic pointe vers un domaine externe). Ces
  chemins restent couverts par les suites automatiques.
- Pages sans test (Profil, Sécurité, Partage, Notifications, pages admin,
  Contacts, Activité) : seulement ouvertes sans erreur. Elles méritent des
  tests UI.
- Tests Go du sidecar `services/gmessages` : hors `make test`, non lancés.
- Login flow v1 / OAuth2 Nextcloud : à vérifier avec un vrai client.

État laissé sur la pile `atrium-audit` (dev, arrêtée par `make down`, données
gardées dans son volume) : agent `audit-bot`, fournisseur mock d'instance, règle
« Factures » désactivée, quelques objets « Audit … » (note, contact, événement,
tâche, fichiers), mails « Audit test v2 » (bob) et « Audit HTML sombre » (alice).

## New dependencies (rule A6)

None.

## Questions for the human

- AUDIT-KO-2 (vue Archive vide juste après « Archiver ») : vu une fois dans la
  relance e2e, plus visible quand on rouvre la vue plus tard. Faut-il un test
  qui archive puis ouvre la vue tout de suite, sans attendre ?
- AUDIT-KO-5 : préférez-vous un délai e2e plus long sur le Pi (`--timeout`),
  ou un `newcomer.spec.ts` plus léger ?
