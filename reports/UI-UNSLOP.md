# UI-UNSLOP: passe « unslop » (polish) sur l'interface normale

- Branch: `night/UI-UNSLOP` · Instance: dev agent (Claude) · Date: 2026-12-09
- Status: done

Méthode : skill `unslop` en **mode polish** (peu de « slop » : Wavium a déjà un
design system `@atrium/ui`, des jetons `--at-*` et une copie sobre). Le
propriétaire a choisi « copie et design » et a demandé de ne pas s'arrêter : la
direction n'a pas été soumise avant, elle est écrite ici.

unslop by Damir Sokolovsky (@heydamir), CC BY 4.0, skill commit 8091f22

## Direction (les 5 lignes)

- **Produit** : un hub personnel (mail, agenda, fichiers, messages) qu'une
  personne partage avec ses agents IA, auto-hébergé.
- **Caractère** : posé, net, un peu chaleureux.
- **Monde** : la mer et le courrier — la vague du logo, le fond d'écran choisi
  par l'utilisateur, le papier blanc du mail HTML.
- **Moments** : le fond d'écran (choisi par l'utilisateur), la tuile de la vague
  sur la page de connexion, le graphique de flux du statut Mail. Le reste du
  chrome reste calme.
- **Signature** : la vague qui s'écrit (logo animé), déjà là ; rien d'ajouté.

Gardés tels quels : palette et jetons, typo, mise en page, fond d'écran, logo,
animations « Lively » de V4-13, tout le mode Chaos, MailBody / iframe du mail.

## Audit (vérifié, puis complété)

Surfaces et couleur
- `shell.css` `.login` : deux lavis radiaux primary/tertiary → surface plate
  (en pratique le fond d'écran de l'utilisateur passe devant).
- `shell.css` `.login-brand .mark` : dégradé #0a3d8f→#00a6c7 + ombre bleue →
  tuile `--at-primary` pleine, vague en `--at-on-primary`, sans ombre.
- `shell.css` `.tour__frame` : même dégradé + ombre colorée → `--at-surface-container-high`.
- `messages` `.ms-qr__scan` : halo coloré (box-shadow 12px primary) → retiré, la
  ligne de scan reste (attente du téléphone = état vivant).
- `.login-card` : ombre 0 10px 40px → ombre neutre courte (1px 2px + 8px 24px).

Typo
- Majuscules espacées → casse de phrase, espacement normal, 13px/500 :
  `ui.css` `.at-app-nav__section` (« PERSONAL » des Réglages, « ALICE MARTIN »
  dans Mail), `shell.css` `.settings-table th`, `.shell-search__heading`,
  `calendar` `.cal-month__head > div` (×2) et `.cal-tg__dow`, `dashboard`
  `.dash-today h3`, `messages` `.ms-sub`, `mail` `.ml-extract h3`.
- Graisse 700 → 500 (titre de connexion, et son tracking négatif retiré) ou 600
  (non-lu Mail, 1er jour du calendrier, numéros du tutoriel et de « Move from
  Google », badge `.ms-kind`).

Icônes
- `Assistant.tsx` (étapes d'outil) et `settings/Agents.tsx` (test du webhook) :
  glyphes ✓/✗/✕ → icônes `check`/`x` du set maison (Tabler), 16px. L'icône d'une
  étape porte un nom (« Done »/« Failed ») pour les lecteurs d'écran.
- `AgentChat.tsx` gardé : le journal d'un agent est dessiné comme un terminal
  (→, ●, ✓, ✗ en monospace), c'est voulu et commenté dans le code.
- ✅ dans Mail : c'est le nom du tag (fonctionnalité V4-41), pas une décoration.

Mouvement (boucles)
- Retirées : `.at-empty .at-icon` (flottement), `.at-progress` (reflet), pulsation
  du jour courant (calendrier), flottement de l'icône « Pick a conversation »
  (Messages). Keyframes `at-float`, `at-shine`, `ml-today` supprimées.
- `.ml-st__dot` : la pulsation ne reste que sur l'état « ok » (la classification
  tourne, la page se rafraîchit toutes les 10 s) ; plus sur « off » ou « erreur ».
- Gardées (vivantes ou explicatives) : spinners, `.agentrun--live`,
  `.ml-flow__thread` (montre dans quel sens le courrier coule ; coupée en
  mouvement réduit), envoi d'un SMS, attente du scan QR et du tap emoji au
  jumelage, aperçu de l'option « Lively ».

Espacement
- Valeurs isolées remises sur la grille de 4 : `.shell-boot` gap 22→24,
  `.whatsnew__card` 18→20, lecteur Mail (30→32, 22→24, 38→40, 70→72, 18→16, gap
  3→4), `.ml-setup__hero`, fieldset du compte, carte de connexion 36→32,
  `.shell-search__heading` 10→12, `.at-app-nav__section` bas 6→8.

Copie
- Rien à corriger : pas de point d'exclamation, pas de mot creux, pas de point
  final sur les boutons/libellés/titres, placeholders courts. Vérifié par grep.

## Passes, en quelques lignes

1. **Espacement** : seulement les valeurs isolées listées plus haut ; les 10/14px
   à l'intérieur des contrôles restent (pas de 2px autorisé par le skill).
2. **Couleur** : plus aucun dégradé d'une teinte à une autre ni d'ombre colorée
   dans le chrome ; l'accent reste là où il veut dire quelque chose (tuile de la
   marque, bouton principal, sélection, anneaux de focus).
3. **Icônes** : un seul set (Tabler), les deux derniers glyphes remplacés.
4. **Copie** : déjà propre.
5. **Typo** : casse de phrase partout, 600 au maximum.
6. **Mise en page** : inchangée (mode polish).
7. **Détails** : rayon de la tuile 28→24 (la carte fait 28, la tuile est un
   contrôle, pas une carte).
8. **Visuels** : inchangés (le fond d'écran est le moment).
9. **Mouvement** : boucles décoratives retirées, entrées et retours de V4-13 gardés.

## Avant / après

1280×720, thème clair et sombre, `prefers-reduced-motion` pour figer les entrées.

| Écran | Avant | Après |
| --- | --- | --- |
| Connexion, clair | [before-login-light](UI-UNSLOP/before-login-light.jpeg) | [after-login-light](UI-UNSLOP/after-login-light.jpeg) |
| Connexion, sombre | [before-login-dark](UI-UNSLOP/before-login-dark.jpeg) | [after-login-dark](UI-UNSLOP/after-login-dark.jpeg) |
| Réglages › Apparence, clair | [before-appearance-light](UI-UNSLOP/before-appearance-light.jpeg) | [after-appearance-light](UI-UNSLOP/after-appearance-light.jpeg) |
| Réglages › Apparence, sombre | [before-appearance-dark](UI-UNSLOP/before-appearance-dark.jpeg) | [after-appearance-dark](UI-UNSLOP/after-appearance-dark.jpeg) |
| Mail, clair | [before-mail-light](UI-UNSLOP/before-mail-light.jpeg) | [after-mail-light](UI-UNSLOP/after-mail-light.jpeg) |
| Mail, sombre | [before-mail-dark](UI-UNSLOP/before-mail-dark.jpeg) | [after-mail-dark](UI-UNSLOP/after-mail-dark.jpeg) |

## Tested

Tout en Docker (projet `atrium-unslop`, port 8096, sous le verrou partagé) :

- `make test` : exit 0 — serveur Bun 452 pass / 0 fail ; web vitest 298/298
  (51 fichiers) ; PHPUnit Atrium OK (130 tests, 374 assertions) et OK (106 tests,
  450 assertions) ; Daily Todo OK.
- `make lint` : exit 0.
- Test de la tâche : `core/web/ui/unslop.test.ts` (6 tests) lit `ui.css`,
  `shell.css` et chaque `apps/*/web/style.css` comme du texte, règles Chaos
  ignorées : pas de majuscules, pas de dégradé d'une teinte à une autre, page de
  connexion plate, pas de graisse > 600, boucles seulement sur la liste des états
  vivants.
- **Il mord** : en remettant la boucle de `.at-empty .at-icon` et le dégradé de
  `.login-brand .mark`, 3 des 6 tests échouent (dégradé, page de connexion,
  boucles) ; restaurés, 6/6.
- `Assistant.ui.test.tsx` vérifie maintenant que l'étape porte une icône nommée
  « Done » au lieu du glyphe ✓.
- Captures avant/après prises avec Playwright (image officielle v1.49.1, comme
  `make test-e2e`) et regardées une à une.

## Left to do

- **Bug trouvé, non corrigé (hors périmètre)** : dans la liste Mail, les actions
  sous l'avatar (étoile, ✅, archiver : 3 × 28px depuis `left: 6px`) débordent
  sur le sujet — l'icône « archiver » couvre les deux premières lettres au survol,
  et en permanence sur écran tactile (`hover: none`). Visible sur les captures
  Mail. Depuis V4-41 (3e bouton). Il faut décider où va le 3e bouton (ligne plus
  haute, actions à droite, ou dans le lecteur seulement) : à faire dans une
  tâche Mail dédiée.

## Suggestions non appliquées (idées plus grandes)

- `.agentrun__line--think` en italique : le gris suffit déjà à distinguer les
  « pensées » ; passer en romain si on veut zéro italique.
- Page de connexion : sous-titre sur deux lignes à 420px (« …in one calm / place ») ;
  une carte de 440px ou un sous-titre plus court éviterait le mot orphelin.
- Statut Mail : le graphique de flux pourrait devenir le seul « moment » coloré
  de la page (aujourd'hui les tuiles chiffrées « pop » aussi à l'entrée).

## New dependencies (rule A6)

None.

## Questions for the human

- Le bug des actions Mail (ci-dessus) : quelle place pour le 3e bouton ?
- La tuile de la vague suit maintenant la couleur d'accent (`--at-primary`,
  avant : bleu fixe en dégradé). C'est voulu (la marque suit le thème) ; à revoir si la vague
  doit rester bleue quel que soit l'accent.

## Released and deployed

On the owner's request, `main` fast-forwarded to UI-UNSLOP plus the two audit
branches (`a5ff68bc`), tagged `v4.8` (V4-45) and `v4.9`, pushed. `make test`
and `make lint` pass on that code.

- `atrium:v4.9` built from `a5ff68bc116c` (clean tree, `WITH_DAILY_TODO=1`);
  `atrium:v4.7` kept as the rollback, `.env` changed on its one image line (run
  by the owner: the switch was refused to the agent by its permission check).
  No backup: no PHP change since v4.7, so no migration or schema change.
- Entrypoint: "installing build ...a5ff68bc116c... (was ...d944bc1cffc6...)",
  `occ upgrade` → "No upgrade required"; app healthy, 0 restarts, cron on v4.9.
- After: `status.php` 200, `/login` 200 on https://100.122.210.35:8443, and the
  served `shell.js` carries `version:"v4.9"` and the Chaos "Calm down" button.
