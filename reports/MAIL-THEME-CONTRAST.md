# MAIL-THEME-CONTRAST: mail HTML illisible en thème sombre

- Branch: `night/MAIL-THEME-CONTRAST` · Instance: dev agent · Date: 2026-12-09
- Status: done

## Done

Cause (audit AUDIT-KO-1) : `MailBody` donnait au cadre du mail la couleur de
texte du shell (claire en sombre) avec `color-scheme:normal`. Le cadre n'ayant
pas le même `color-scheme` que la page, le navigateur peint un fond blanc
opaque : texte `#e1e2e8` sur blanc, ~1,3:1. Et la couleur était mémorisée
sur `[html, plain]` seulement, donc jamais recalculée au changement de thème.

Décision du propriétaire, « feuille blanche » :

- **Mail HTML** : toujours une feuille blanche (`background:#fff`, texte
  `#1f1f1f`, `color-scheme:light`, liens `#8a4fb5` = 5,4:1 sur blanc), marge
  intérieure 16/20 px, coins arrondis 12 px (classe `.ml-body--sheet`). Les
  couleurs propres au mail ne sont pas touchées.
- **Mail texte** : suit le thème (couleur de texte du shell, fond transparent,
  `color-scheme` copié de `:root` pour que le cadre reste transparent), liens
  de la couleur du texte (le violet faisait 3,2:1 sur fond sombre).
- Petit hook `useThemeChange()` : observe `data-theme` sur `<html>` (posé par
  `shell/theme.ts`) et `prefers-color-scheme` (mode « système »), et fait
  reconstruire le `srcDoc`.

Fichiers : `apps/mail/web/index.tsx`, `apps/mail/web/style.css`,
`apps/mail/web/mail.ui.test.tsx`.

## Tested

- 5 nouveaux tests (`mail.ui.test.tsx`, bloc « the mail body is readable in
  both themes ») : mail HTML et mail texte, thème clair et sombre ; le test
  lit le `srcdoc`, en déduit le fond réellement vu (fond propre, sinon
  transparent si le `color-scheme` correspond à la page, sinon toile opaque)
  et exige texte et liens ≥ 4,5:1 ; plus le changement clair → sombre d'un
  mail texte ouvert.
- Les tests mordent : correctif retiré, 4 des 5 échouent (HTML clair : fond
  `#f8f9fc` au lieu d'une feuille blanche ; HTML sombre, texte sombre et
  changement de thème : texte clair sur toile blanche ~1,3:1, pas de recalcul).
  Correctif remis : 26/26 dans `mail.ui.test.tsx`.
- `make test` : OK (exit 0) -- serveur Bun 452 pass / 1 skip / 0 fail, web vitest 287/287 (49 fichiers), PHPUnit OK 130 tests + OK 106 tests, Daily Todo OK.
- `make lint` : OK (exit 0).

### Vérifié dans un vrai navigateur (2026-12-09)

`tests/e2e/mail-dark.spec.ts` (Chromium, stack de dev, mail HTML déposé par
`tests/e2e/send-contrast-mail.php`) : un paragraphe sans couleur et un en `#333`
atteignent 4,5:1 en thème sombre et clair (2 passed). Avec le `MailBody` de
`main`, le test sombre échoue : `rgb(225, 226, 232) on rgb(255, 255, 255)`, le
bug d'origine. Vu au passage : GreenMail 2.1.3 ne renvoie pas le corps d'un mail
HTML en une seule partie (« Could not load message ») ; un vrai serveur IMAP
n'est pas concerné a priori (à vérifier), le mail de test est donc multipart.

## Left to do

- Pas vérifié dans un vrai navigateur (pas de stack lancée pour l'œil) : à
  regarder une fois sur « Dîner samedi ? » en sombre.

## New dependencies (rule A6)

None.

## Questions for the human

Aucune.
