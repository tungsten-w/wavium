# V4-CHAOS: mode d'animation « Chaos »

- Branch: `night/V4-CHAOS` · Instance: Claude (Opus 5.5), agent dev · Date: 2026-12-09
- Status: done (pas poussé, pas déployé, pas d'image construite : en attente du propriétaire)

## Done

Demande du propriétaire : un mode « fun » où chaque geste met des confettis et
du désordre partout. Version v4.9.

- **Réglage** : Paramètres > Apparence > Animations a une troisième option,
  « Chaos » (« Confetti and mess everywhere »), à côté de Lively et Calm. Par
  appareil (`localStorage['atrium.motion'] = 'chaos'`), désactivé par défaut.
  `MotionMode` gagne `'chaos'` ; `applyTheme` pose `html[data-motion="chaos"]`
  et démarre/arrête les effets. Pastille : barres arc-en-ciel saccadées + 🎉 qui
  gigote.
- **Effets** (`core/web/shell/chaos.ts`, un seul module, aucune dépendance) :
  - appui du pointeur n'importe où : 40 confettis depuis le pointeur sur un
    `<canvas>` plein écran, une secousse de 280 ms de `#atrium`, un « pop »
    synthétisé (WebAudio, oscillateur + gain, `AudioContext` créé au premier
    appui) ;
  - frappe dans un champ texte / textarea / contenteditable : un emoji jaillit
    du champ à chaque saisie (pas pour une case à cocher, un curseur, une couleur) ;
  - survol des boutons, liens, lignes de liste cliquables, cartes : ils
    gigotent (CSS sous `:root[data-motion='chaos']`, dans
    `prefers-reduced-motion: no-preference`).
- **Garde-fous** :
  - le canvas et les emojis ont `pointer-events: none` et `aria-hidden` ; la
    secousse est une animation CSS sans `fill`, donc aucune transformation ne
    reste après ; pas de secousse quand l'appui est dans un champ texte (curseur
    et sélection restent en place) ; les écouteurs sont passifs et n'appellent
    jamais `preventDefault` ;
  - plafond de 250 confettis ; la boucle `requestAnimationFrame` s'arrête et le
    canvas est retiré quand il n'y a plus rien en l'air ; chaque emoji est retiré
    à la fin de son animation (et au plus tard après 1 s) ;
  - `prefers-reduced-motion: reduce` : rien du tout (ni effets, ni son, ni
    bouton) ; un changement du réglage système est suivi en direct ;
  - bouton fixe « 🧘 Calm down » en bas à gauche (`aria-label` « Calm down:
    turn Chaos animations off »), atteignable au clavier, hors de `#atrium` donc
    il ne bouge pas : un clic remet Lively. La page Apparence se met à jour
    (événement `atrium-motion` envoyé par `setMotion`) ;
  - quitter Chaos (Lively, Calm ou le bouton) retire les écouteurs, le canvas,
    le bouton, les emojis et ferme l'`AudioContext` ;
  - les événements dans une iframe (corps des mails, pages classiques) ne
    remontent pas au document du shell : aucun effet dedans.
- **v4.9** : entrée `## v4.9` dans `CHANGELOG.md` et dans
  `core/web/shell/whatsnew.ts`, comme pour v4.7/v4.8.

Fichiers : `core/web/shell/chaos.ts` (nouveau), `core/web/shell/chaos.ui.test.tsx`
(nouveau), `core/web/shell/theme.ts`, `core/web/shell/settings/Appearance.tsx`,
`core/web/shell/shell.css`, `CHANGELOG.md`, `core/web/shell/whatsnew.ts`,
`TASKS.md`, `docs/agents-journal.md`.

## Tested

- `chaos.ui.test.tsx`, 4 tests : choisir Chaos l'enregistre, pose la marque,
  affiche le bouton, un appui crée le canvas et des confettis, une saisie un
  emoji (pas une case à cocher) ; Lively arrête tout et un appui ne fait plus
  rien ; « Calm down » remet Lively en un clic et la page Apparence suit, Calm
  arrête aussi ; reduce-motion système : rien ; 50 appuis + clics sur un bouton :
  ses 50 clics arrivent, ≤ 250 confettis, et `shell.css` garde
  `pointer-events: none` sur l'overlay et une secousse sans transformation
  résiduelle.
- Le test mord : en neutralisant le plafond (`if (false && particles.length > MAX)`),
  le 4e test échoue (« expected 2000 to be less than or equal to 250 ») ; code
  remis, il repasse.
- `make build` : OK.
- `make test` (préfixe `COMPOSE_PROJECT_NAME=atrium-chaos`, sous `flock`) : OK ; serveur Bun 452 pass / 0 fail, web 287 tests / 50 fichiers (dont les 4 de Chaos), PHPUnit Atrium OK (130 tests), Daily Todo OK (106 tests).
- `make lint` : OK. `make down` fait ensuite.

### Vérifié dans un vrai navigateur (2026-12-09)

`tests/e2e/chaos.spec.ts` (Chromium, stack de dev) : passed. Un clic jette les
confettis (canvas en `pointer-events: none`) et le test de hit-testing tombe bien
sur le bouton sous le canvas ; la saisie fait sortir des emojis ; le canvas
disparaît une fois les confettis tombés ; « Calm down » éteint tout ; aucune
erreur de page. Premier essai : les confettis restaient > 10 s sur le Pi (durée
de vie comptée en images, et Chromium headless en dessine peu) ; la durée de vie
est maintenant une échéance en millisecondes (1 à 2 s). Le son n'a pas été
écouté (pas de sortie audio sur la machine).

## Left to do

- Non vérifié dans un vrai navigateur (pas de pile lancée, pas de capture) :
  rendu du canvas, son, ressenti de la secousse. happy-dom n'a ni canvas 2D ni
  WebAudio, le code s'en passe sans erreur.
- Le « clic jamais mangé » est vérifié par le DOM et la règle CSS, pas par un
  vrai hit-testing.

## New dependencies (rule A6)

Aucune.

## Questions for the human

- Le bouton « Calm down » est en bas à gauche : à déplacer si une autre
  interface y est déjà ?
- Les gigotements au survol s'appliquent à tous les boutons et liens : à
  limiter si c'est trop pour un usage quotidien (c'est le but, selon la demande).
