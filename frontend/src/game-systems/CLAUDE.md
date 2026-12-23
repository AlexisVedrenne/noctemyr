# Systèmes de jeu

Architecture : `documents/game-systeme/game-systems-architecture.md`. Détail par système : `documents/architecture/systemes-de-jeu.md`.

- Un système = son dossier : `index.ts` (enregistrement), `adapter.ts`, `types.ts`, `i18n.ts`, `rules.fr.md`, `rules.en.md`, `logo.svg`, sa fiche. Le reste de l'appli ne connaît pas un système par son nom.
- Points d'extension : `core/GameSystemRegistry.ts` (`actorCatalog`, `combatReward`, `theme`…). En ajouter un plutôt qu'un `if (key === …)`.
- Textes : `useSystemI18n('<clé>')`. **La fiche enregistre des clés, jamais un libellé.** Un jet au chat s'écrit dans la langue de celui qui lance.
- Lire et écrire par `core/sheetAccess.ts`. Fiche `null` = valeurs par défaut du système.
- Un calcul présent au serveur et au front (PV, CA, initiative) se change **des deux côtés**.
- Suffixes de jet hors traduction : `·R:n` (Vestigia), `·S:n` (sous la valeur).

## 5E (`srd5e/`)

- Règles et termes : SRD 5.2.1, version française officielle. En cas de doute, le texte du SRD prime.
- `spells.ts`, `creatures.ts` et `texts/` sont générés ; leurs copies serveur aussi.
- Les PX sont indicatifs : ils ne bloquent jamais la montée de niveau (choix de l'utilisateur).
