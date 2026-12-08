# AUDIT-WEAKNESSES: points faibles de Wavium, classés

- Branch: `night/AUDIT-WEAKNESSES` · Instance: audit agent (Claude) · Date: 2026-12-08
- Status: done (audit en lecture seule, aucun code modifié)

## Done

Audit du code propre à Atrium/Wavium sur `main` (`4b22a7c1`, v4.7) : `server/`
(serveur Bun, couche agent, IA), `core/web/` et `apps/*/web` (React), parties
Atrium de `apps/mail/lib`, `lib/private/Agent`, `lib/private/Authentication/Scope`,
`core/Controller/AtriumAgentController.php`, `deploy/`. Méthode : `ponytail-audit`
(cartographie, flux de bout en bout, chaque constat appuyé sur un cas concret).
Charge supposée : une instance personnelle sur Raspberry Pi, 1 à 3 personnes,
quelques agents, Wavium exposé sur Internet derrière Caddy.

Les constats sont plus bas, classés par gravité. Ce qui est déjà suivi ailleurs
est marqué « déjà connu (id) » et regroupé à la fin, pour ne pas le répéter.

## Tested

- Aucun `make test` / `make lint` : rien n'a été modifié dans le code (règle A5
  sans objet pour un rapport). Aucune stack démarrée, aucun conteneur `wavium-*` touché.
- Lecture du code et `git grep` sur l'arbre. Une seule vérification sur une image :
  `docker create atrium:v4.7` (conteneur arrêté, jamais démarré, supprimé aussitôt)
  pour lire `/usr/local/etc/php-fpm.d/` : `zz-atrium.conf` (`listen = 127.0.0.1:9000`)
  surcharge bien `docker.conf` (`listen = 9000`). PHP-FPM n'est donc pas exposé :
  piste écartée, pas de constat.
- Ce qui est marqué « à vérifier » n'a pas été reproduit (il faudrait une stack).

## Left to do

- Ne pas lu en détail : `services/gmessages` (Go), `apps/daily_todo`, les UIs
  Calendar/Files/Contacts au-delà des liens et du rendu HTML, les migrations PHP
  une par une, `night.sh` et `.claude/agents/`.
- Chaque constat propose un correctif ; aucun n'est appliqué (demandé : ne rien corriger).

## New dependencies (rule A6)

None.

## Questions for the human

1. C1 : préférez-vous que « Retirer le compte » soit refusé tant qu'il existe des
   mails « seulement dans Wavium », ou que ces mails soient gardés sous un compte
   archivé (lecture seule) ?
2. H2 : des mots de passe d'application humains *à portée* (`--scope`) sont-ils
   utilisés aujourd'hui (application tierce, script) ? Cela fixe l'urgence de H2.
3. M4 : combien de temps dure la sauvegarde de 03h30 sur l'instance (ligne
   `verifiee` de `backup.log`) ? Wavium est en maintenance pendant tout ce temps.

---

## Constats

Comptes : **1 critique, 4 hautes, 5 moyennes, 7 basses** (17 constats), plus la
liste « déjà connu » à la fin.

### Critique

#### C1. Retirer un compte mail, ou supprimer un dossier, efface les mails « seulement dans Wavium »

- **Catégorie** : perte de données (règle non négociable « ne jamais supprimer un mail »).
- **Preuve** :
  - `apps/mail/lib/Service/AccountService.php:149` : `delete()` fait `$this->mapper->delete($mailAccount);` et rien d'autre.
  - `apps/mail/lib/Service/CleanupService.php:50-52` puis `apps/mail/lib/Db/MailboxMapper.php:255` et `apps/mail/lib/Db/MessageMapper.php:1677` : le `CleanupJob` quotidien supprime les dossiers dont le compte n'existe plus, puis **toutes** les lignes `mail_messages` dont le dossier n'existe plus, y compris celles marquées `server_gone_at` (la seule copie restante).
  - `apps/mail/lib/Service/MailManager.php:711-719` : `deleteMailbox()` ne compte que les mails **du serveur** (`STATUS_MESSAGES`) ; un dossier qui ne contient plus que des mails gardés par Wavium passe le contrôle, puis `$this->mailboxMapper->delete($mailbox)` les rend orphelins, et le même `CleanupJob` les efface.
  - Contraste : quand un dossier disparaît **côté serveur**, `apps/mail/lib/Service/Sync/MailboxSync.php:195-207` déplace d'abord « la dernière copie de chaque mail » dans un dossier qui reste. Les deux chemins décidés par l'utilisateur n'ont pas cette protection.
  - Textes trompeurs : `apps/mail/web/Account.tsx:41` « This does not delete mail from the mail server. » ; `apps/mail/web/index.tsx:339` « Delete the folder … and its messages on the mail server? ».
- **Impact concret** : le propriétaire retire puis rajoute son compte Orange ou Gmail (cas courant pour changer de mot de passe ou de méthode de connexion). Le lendemain, tous les mails que le serveur n'avait plus (Corbeille purgée par Gmail, mails effacés depuis le téléphone) ont disparu de Wavium. `mail_bodies` garde le texte sous l'ancien `account_id`, mais plus rien ne permet de l'afficher. Un agent qui a `mail:delete` en « allowed » peut faire la même chose avec son jeton (`DELETE /apps/mail/api/accounts/{id}` ; d'après la règle de verbe de `ScopeMiddleware`, cela demande `mail:delete`. À vérifier : `MailScopes` ne cite pas ce contrôleur).
- **Correctif proposé** : (1) dans `AccountService::delete()`, refuser (`ClientException`) tant que le compte a des lignes `server_gone_at IS NOT NULL`, avec un message clair ; (2) dans `MailManager::deleteMailbox()`, réutiliser le déplacement de `MailboxSync` (dernières copies vers un dossier qui reste) avant `mailboxMapper->delete()` ; (3) corriger les deux textes de confirmation ; (4) un test dans `apps/mail/tests/Unit/Atrium/KeptMailTest.php` : retirer le compte ou le dossier, lancer `CleanupService`, le mail gardé est toujours là.
- **Effort** : M.

### Haute

#### H1. N'importe qui peut faire tomber Wavium avec un gros POST sur `/agent/…`, sans être connecté

- **Catégorie** : sécurité (déni de service avant authentification), Pi.
- **Preuve** : `server/index.ts:180` : `if (agent && req.body) req = new Request(req, { body: await req.arrayBuffer() })`. Cela s'exécute **avant** toute authentification, pour tout chemin `/agent/*` et `/.well-known/oauth-*`. La seule borne est `maxRequestBodySize`, qui vaut par défaut `'10G'` (`server/limits.ts:41`) ou `PHP_UPLOAD_LIMIT` (10G dans `deploy/wavium/compose.yaml`). Caddy laisse passer 10 GB (`deploy/wavium/Caddyfile`, `max_size 10GB`).
- **Impact concret** : `curl -X POST --data-binary @3G.bin https://<domaine>/agent/x`. Bun garde les 3 Go en RAM. Le conteneur `app` est limité à 2 Go (`mem_limit`), il est tué, et tout Wavium tombe avec lui : web, DAV, clients Nextcloud, agents. On peut recommencer à chaque redémarrage.
- **Correctif proposé** : avant `arrayBuffer()`, refuser avec une 413 au-delà d'une petite limite pour l'agent (par exemple `UPLOAD_MAX` + 1 Mo = 26 Mo, la plus grosse route est `/agent/v1/mail/uploads`). Un `content-length` trop grand est refusé tout de suite. Un corps envoyé en chunked passe par `spoolBody(body, { maxBytes })`, qui existe déjà dans `server/spool.ts`. Ajouter un test dans `server/` : une requête trop grosse reçoit 413 et l'agent n'est jamais appelé.
- **Effort** : S.

#### H2. Un mot de passe d'application à portée limitée peut créer un agent plus large et valider des approbations

- **Catégorie** : sécurité (autorisation, contournement des scopes).
- **Preuve** :
  - `lib/private/Authentication/Scope/RouteScopes.php:60` : `'…AtriumAgentController::whoami' => []`, donc n'importe quel jeton peut appeler `whoami`.
  - `core/Controller/AtriumAgentController.php:89` : la réponse ne dit que `'agentToken' => $this->scopeContext->isAgent()`. Elle ne dit pas si un jeton humain est limité.
  - `server/agent/auth.ts:107-121` : `owner()` ne refuse que `caller.isAgent || caller.agentToken`. Un jeton humain limité à `files:read` passe.
  - `server/agent/owner.ts:146` et suivantes (création d'agent avec `preset: 'everything'`, puis `newToken`), et `:258` (approve/reject). Les jetons sont créés par un appel interne (`AtriumAgentController.php:301`, `:360`, `newTokenScope(…, true)`), où le contexte n'a aucun scope. La règle « un jeton limité ne crée que des jetons plus étroits » (`ScopeGuard.php`, `covers()`) ne s'applique donc jamais.
- **Impact concret** : une application tierce à qui l'on a donné un jeton `files:read` crée un agent avec le préréglage « everything » et reçoit un jeton agent avec `mail:read`/`mail:write`. Elle peut aussi approuver un `mail_send` en attente. Exposition : seulement si des jetons humains à portée existent (`occ user:add-app-password --scope` ou l'API des réglages ; aucune UI React ne les crée aujourd'hui).
- **Correctif proposé** : `whoami` renvoie aussi `scoped: true` quand `getScopeSet()` est non nul et ne couvre pas `*`. `Auth.owner()` refuse alors avec « Use your browser session or a full app password ». Ajouter un test dans `server/agent/auth.test.ts` et dans `AtriumAgentControllerTest.php`.
- **Effort** : S.

#### H3. Deux mails différents avec le même Message-ID partagent une seule « copie Wavium »

- **Catégorie** : perte de données / intégrité (copie locale de chaque mail).
- **Preuve** :
  - `apps/mail/lib/Service/Triage/TriageService.php:175-177` : la clé est `md5($messageId)` pour tout le compte.
  - `:983-995` : l'insertion de `mail_bodies` est faite une fois ; la seconde échoue en silence (`// Another worker stored it first.`).
  - `:1029-1033` : `storeReaderCopy()` réécrit `reader_body` à chaque ouverture, pour la même clé.
  - `apps/mail/lib/Controller/MessagesController.php:221-229` : la lecture prend la copie par cette clé et ne demande plus le serveur.
  - `apps/mail/lib/Service/StoredAttachments.php:45-53` : la purge des pièces jointes regarde « une ligne avec ce Message-ID est encore sur le serveur ».
- **Impact concret** : certains expéditeurs réutilisent le même Message-ID (outils d'envoi mal faits, notifications). Le second mail s'ouvre avec le corps du premier, sous ses propres en-têtes. Son texte n'est jamais gardé : quand il quitte le serveur, il est perdu. Les agents (`storedBody`, `server/agent/mail/read.ts:398`) lisent aussi le mauvais corps. Variante d'attaque, à vérifier : un expéditeur qui connaît à l'avance le Message-ID d'un mail légitime remplace son contenu affiché.
- **Correctif proposé** : le plus petit correctif sûr est dans `storeBody()`. Quand une ligne existe déjà pour ce hash avec un autre `sent_at` ou un autre expéditeur, garder ce mail sous la clé de repli `db:<id>` (que `hash()` sait déjà produire). Il faut alors un moyen de retrouver cette clé à la lecture (une colonne `body_hash` sur la ligne, ou une table de correspondance). Plus un test qui stocke deux mails de même Message-ID et relit chacun.
- **Effort** : M.

#### H4. Les garde-fous « ne jamais supprimer » de Mail n'ont aucun test qui tourne

- **Catégorie** : code risqué sans test.
- **Preuve** : `apps/mail/lib/Service/MailManager.php:353-357` (expunge seulement après 30 jours), `:799-826` (`assertTrashAgeAllowsDelete`), `:853-856` (« vider » refusé), `:711-714` (dossier non vide refusé), `apps/mail/lib/BackgroundJob/TrashRetentionJob.php:56` (`max($retentionDays, MIN_TRASH_DAYS)`). `make test-php` lance seulement `apps/mail/tests/phpunit.xml`, qui contient `<directory>Unit/Atrium</directory>`. Un `grep` sur `MIN_TRASH_DAYS|assertTrashAge|Emptying is disabled|still holds` dans `apps/mail/tests` et `tests/` ne trouve rien. Les tests upstream de `MailManager` ne sont plus dans l'arbre.
- **Impact concret** : une mise à jour de Mail, ou un refactor, qui casse l'un de ces `if` passe `make test` au vert. On ne le découvre qu'avec un mail perdu.
- **Correctif proposé** : un `NeverDeleteTest.php` dans `Unit/Atrium` (avec `MailDbTestCase` + GreenMail, comme `PendingOpsTest`) : expunge refusé avant 30 jours et accepté après ; `clearMailbox` sur la Corbeille refusé ; dossier non vide refusé ; `TrashRetentionJob` avec 7 jours garde encore un mail de 10 jours. Vérifier que chaque test casse quand on retire le garde-fou.
- **Effort** : M.

### Moyenne

#### M1. Les échecs de connexion par la couche agent sont comptés contre 127.0.0.1

- **Catégorie** : sécurité (anti-bruteforce, journaux), disponibilité.
- **Preuve** : `server/agent/auth.ts:81` vérifie chaque en-tête `Authorization` en appelant `whoami` en PHP. Cet appel part de `server/agent/phpcall.ts:45`, avec `REMOTE_ADDR` `'127.0.0.1'` et sans `X-Forwarded-For`. Côté PHP, `lib/private/User/Session.php:394-395` et `:469` (`registerAttempt('login', $remoteAddress, …)`) comptent l'échec pour cette adresse. 127.0.0.1 n'est pas exemptée (`BruteforceAllowList.php` ne lit que `bruteForce/whitelist_*`).
- **Impact concret** : quelqu'un essaie des mots de passe en Basic sur `/agent/mcp`. (1) Le journal dit `Login failed: 'alice' (Remote IP: '127.0.0.1')` : fail2ban ou un examen du journal ne voient pas l'attaquant. (2) Le freinage s'applique à **toutes** les connexions Basic passées par la couche agent, et au-delà du maximum elles sont refusées pour tout le monde. À vérifier : seuil exact et effet sur les agents en Bearer (a priori non touchés).
- **Correctif proposé** : passer l'adresse réelle du client à `whoami` (`raw()` accepte déjà un `remote` ; `clientIp()` existe dans `auth.ts`) au lieu de `'127.0.0.1'`.
- **Effort** : S.

#### M2. Les curseurs « id > dernier vu » sautent pour toujours les lignes validées dans le désordre

- **Catégorie** : bug (mails invisibles pour les agents, événements et règles manqués).
- **Preuve** : `server/agent/mail/keys.ts:53-56` (`MAX(id)` puis `WHERE m.id > $1`), `server/agent/mail/arrival.ts:84`, `server/agent/rules/index.ts:193`, `server/agent/calendar/feed.ts:126`. Les lignes `mail_messages` sont insérées dans une transaction (`apps/mail/lib/Db/MessageMapper.php:277-278`, `insertBulk`), et la synchro du cron peut tourner en même temps qu'une synchro lancée depuis l'UI ou « Run now ».
- **Impact concret** : la transaction A prend les ids 100-150 et valide **après** la transaction B (151-160). Si `syncKeys` passe entre les deux, le curseur saute à 160. Les mails 100-150 n'ont jamais de `message_key` : ils restent invisibles pour `mail_message_list`, sans `mail.received` et sans règle appliquée, sans aucune erreur. À vérifier : fréquence réelle sur l'instance.
- **Correctif proposé** : `syncKeys` : remplacer `id > MAX(id)` par un anti-join (`NOT EXISTS` dans `atrium_agent_mailkeys`) sur une fenêtre récente (par exemple `id > MAX(id) - 5000`). Pour les curseurs d'événements, relire une petite fenêtre en arrière ; les `dedupe_key` évitent déjà les doublons.
- **Effort** : M.

#### M3. Une sauvegarde nocturne qui échoue ne prévient personne

- **Catégorie** : perte de données (sauvegardes), UX d'exploitation.
- **Preuve** : `deploy/wavium/backup-cron.sh` n'écrit `ECHEC` que dans `$DEST/backup.log` (cinq branches d'échec, aucune notification), alors que l'instance a déjà ntfy (`ATRIUM_NTFY_URL` dans `deploy/wavium/compose.yaml`). Même schéma que l'échec silencieux du point courrier (V4-25) et que l'incident disques (`reports/INCIDENT-2026-11-24-disques.md` : « Aucune sauvegarde de Wavium n'existe »).
- **Impact concret** : le disque de sauvegarde se démonte (`nofail`), le script refuse d'écrire, c'est le bon comportement. Mais personne ne le sait pendant des semaines, jusqu'au jour où il faut restaurer.
- **Correctif proposé** : une fonction `fail()` qui écrit la ligne `ECHEC` et fait `curl -fsS -d "$msg" "$WAVIUM_NTFY_URL"` quand la variable est définie. Elle remplace les `say "ECHEC…"; exit 1`.
- **Effort** : S.

#### M4. Chaque nuit, Wavium est en maintenance pendant toute la compression de `data/`

- **Catégorie** : performance sur Pi, UX quotidienne, disque.
- **Preuve** : `deploy/backup.sh:62` (`maintenance:mode --on`) reste actif pendant `pg_dump` **et** pendant `tar -czf - config/config.php data` (`:68`) : tout `data/`, aperçus `appdata_*` compris, compressé par un seul cœur. Ensuite 30 copies complètes (`KEEP=30`, `backup-cron.sh`).
- **Impact concret** : à 03h30, les clients de synchronisation, le téléphone (DAV) et les agents reçoivent des 503 pendant toute la durée du tar. Sur un Pi, cela se chiffre en dizaines de minutes pour quelques dizaines de Go (à vérifier dans `backup.log`). 30 copies complètes de `data/` remplissent le disque de sauvegarde.
- **Correctif proposé** : couper le mode maintenance juste après `pg_dump` (le dump est cohérent par lui-même), et exclure les aperçus du tar (`--exclude='data/appdata_*/preview'`), car ils se régénèrent.
- **Effort** : S.

#### M5. Pièces jointes non gardées quand le mail quitte le serveur sans avoir été téléchargé

- **Catégorie** : perte de données. **Déjà connu (documenté dans `docs/lessons.md:46`, sans tâche).**
- **Preuve** : `docs/lessons.md:46` (« Attachments are stored only when someone downloads them ») ; `apps/mail/lib/Service/MailManager.php` `getMailAttachments()` : pour un mail parti du serveur, seulement `$stored->forMessage(…)`.
- **Impact concret** : Gmail purge sa Corbeille après 30 jours. Une facture en PDF jamais ouverte dans Wavium est perdue, alors que Wavium garde le texte du mail et donne l'impression d'en avoir une copie complète.
- **Correctif proposé** : au minimum, le dire dans le lecteur (« pièce jointe non gardée ») ; au mieux, garder les pièces jointes sous une taille donnée au moment où le mail arrive dans la Corbeille. C'est une décision pour le propriétaire.
- **Effort** : M.

### Basse

#### B1. `ReaderBackfill::candidates()` charge tout le retard pour n'en garder que 25

- **Catégorie** : performance (Pi).
- **Preuve** : `apps/mail/lib/Service/ReaderBackfill.php:33-58` : la requête n'a pas de `LIMIT`, `fetchAll()`, puis `break` à 25 en PHP. Elle tourne toutes les 10 min pour chaque compte (`ReaderBackfillJob.php:44`).
- **Impact concret** : avec un retard de 50 000 mails, chaque passage lit 50 000 lignes (avec deux jointures sur `MD5(message_id)`) pour en traiter 25, pendant des semaines.
- **Correctif proposé** : `LIMIT ?` en SQL (par exemple `limit * 4`, pour absorber les doublons de Message-ID).
- **Effort** : S.

#### B2. L'enregistrement OAuth dynamique est ouvert et sans plafond

- **Catégorie** : sécurité (abus), disque.
- **Preuve** : `server/agent/oauth.ts:189-211` : `POST /agent/oauth/register` sans authentification ni limite de débit. Le nettoyage ne touche que les clients inutilisés **de plus de 30 jours**. Le nom (`client_name`) est choisi par l'appelant et s'affiche sur l'écran de consentement.
- **Impact concret** : un script insère des millions de clients (jusqu'à 10 URIs de 2 000 caractères chacun) sur la base du Pi. Un client nommé « Claude Desktop » rend aussi l'hameçonnage par consentement plus crédible (l'écran montre bien l'hôte de redirection, ce qui limite le risque).
- **Correctif proposé** : refuser au-delà de N clients `dcr` jamais utilisés (par exemple 200), et passer à 1 jour le délai de nettoyage des clients jamais utilisés.
- **Effort** : S.

#### B3. Bun est téléchargé dans l'image sans vérifier son empreinte

- **Catégorie** : sécurité (chaîne d'approvisionnement).
- **Preuve** : `deploy/Dockerfile:20` : `curl -fsSL -o /tmp/bun.zip "https://github.com/oven-sh/bun/releases/download/bun-v${BUN_VERSION}/…"`, sans `sha256sum -c`. L'image de base, elle, est épinglée par digest (`:6`).
- **Impact concret** : une release GitHub modifiée, ou un téléchargement corrompu, entre dans l'image de production sans que personne le voie.
- **Correctif proposé** : un `ARG BUN_SHA256_X64` / `_ARM64` et `echo "$sum  /tmp/bun.zip" | sha256sum -c`.
- **Effort** : S.

#### B4. La liste de refus de la démo publique a des trous

- **Catégorie** : sécurité (démo publique), à vérifier.
- **Preuve** : `server/publicdemo.ts:48-57` : liste de refus. On n'y trouve ni `/settings/personal/authtokens` (supprimer ou effacer à distance les sessions des autres visiteurs, qui partagent le même compte) ni `PATCH /apps/mail/api/accounts/{id}` (seuls `PUT` et `DELETE` sont refusés).
- **Impact concret** : un visiteur de la démo déconnecte ou « efface » les autres visiteurs d'alice, ou change le dossier Corbeille du compte de démo, jusqu'à la remise à zéro de 04:00.
- **Correctif proposé** : ajouter ces deux règles, avec un test dans `server/publicdemo.test.ts`.
- **Effort** : S.

#### B5. La recherche d'agent est recopiée trois fois

- **Catégorie** : dette (duplication).
- **Preuve** : le même appel `php.ocs('GET', 'core/atrium/agent/internal/agents', { query: { uid } })` suivi de `res.agents[0]` se trouve dans `server/agent/index.ts:84-85` (`approvals.ctxFor`), `:91-92` (OAuth) et `server/agent/owner.ts:57-58` (`ownedAgent`).
- **Impact concret** : une règle ajoutée à un seul endroit (agent désactivé, propriétaire changé) laisse les deux autres chemins l'accepter. Par exemple, `oauth.caller()` ne regarde pas `enabled`.
- **Correctif proposé** : une fonction `agentInfo(php, uid)` dans `index.ts`, utilisée par les trois.
- **Effort** : S.

#### B6. Le hash du contenu approuvé ne protège de rien

- **Catégorie** : dette (code qui donne une fausse assurance).
- **Preuve** : `server/agent/approvals.ts:83-85` écrit `payload` et `sha256Hex(payload)` dans la même ligne ; `:183` compare l'un à l'autre au moment d'approuver.
- **Impact concret** : quiconque peut modifier `payload` en base peut aussi modifier `payload_hash` ; la vérification ne détecte qu'une corruption accidentelle. Le message « What was approved changed after the request » laisse croire à une protection qui n'existe pas. La vraie protection, c'est `stillValid`.
- **Correctif proposé** : supprimer la comparaison, ou la signer en HMAC avec le secret de l'instance (une ligne, avec `hmacHex` déjà dans `util.ts`).
- **Effort** : S.

#### B7. Un chemin personnel dans le dépôt, et des réservations de tâches abandonnées

- **Catégorie** : dette, hygiène du dépôt (règles P0-2 et A8).
- **Preuve** : `deploy/wavium/backup-cron.sh:22` : `DEST=${WAVIUM_BACKUP_DEST:-/home/oxygen/wavium-backups}` (nom d'utilisateur de l'hôte dans un script générique). `TASKS.md` : P4-1, P4-4, P4-5, P4-6, P6-1, P6-2 et P6-4 sont `[~]` depuis le 2026-11-13 (25 jours), alors que la règle A8 demande de les remettre à `[ ]` après 30 minutes de blocage.
- **Impact concret** : une nouvelle installation sauvegarde dans un dossier qui n'existe pas. Un agent de nuit croit ces sept tâches prises et ne les fait jamais.
- **Correctif proposé** : rendre `WAVIUM_BACKUP_DEST` obligatoire (`${WAVIUM_BACKUP_DEST:?…}`) ; le propriétaire libère ou ferme les sept réservations.
- **Effort** : S.

---

## Déjà connu (non recompté)

- Rebond DNS entre la vérification et la connexion d'un webhook : documenté dans `server/agent/netguard.ts:16`.
- Création de dossier sur Orange qui finit en erreur, dossier invisible jusqu'au `SyncJob` : V4-36.
- Filtre ✅ dans la liste Mail : V4-42. Règles déterministes sans IA, action `tag` : V4-29. Une correction humaine reste un indice de prompt : V4-30.
- `make up` qui boucle après une installation interrompue : V4-31.
- Tags non publiés en mots-clés IMAP : V4-33.
- Le tag d'image peut devancer le CHANGELOG : V4-38.
- Pièces jointes non gardées : M5 ci-dessus (documenté dans `docs/lessons.md`).

## Vérifié et sans problème

Pour que les prochains audits ne refassent pas ce travail. Webhooks et URLs de
fournisseurs IA personnels : contrôle des adresses internes à l'enregistrement
et à chaque envoi, redirections non suivies (`netguard.ts`, `ai/http.ts:88-97`).
OAuth : PKCE S256 obligatoire, code à usage unique, rotation du refresh token
avec révocation si on le rejoue. Approbations : seul le `grantor` peut approuver,
un agent ne peut pas le faire. L'agent ne peut déplacer un mail ni vers la
Corbeille ni vers Junk (`mail/write.ts:271`). Le corps d'un mail s'affiche dans
un iframe `sandbox` sans `allow-scripts`, avec sa propre CSP. L'aperçu Markdown
des notes échappe tout avant de mettre en forme. React 19 neutralise les liens
`javascript:`. Les clés IA sont chiffrées en AES-256-GCM. PHP-FPM écoute
seulement sur 127.0.0.1 dans l'image v4.7. `X-Atrium-Internal` est retiré de
toutes les requêtes venant de l'extérieur.
