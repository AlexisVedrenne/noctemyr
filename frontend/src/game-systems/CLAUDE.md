# Systèmes de jeu

Architecture : `documents/game-systeme/game-systems-architecture.md`. Détail par système : `documents/architecture/systemes-de-jeu.md`.

- Un système = son dossier : `index.ts` (enregistrement), `adapter.ts`, `types.ts`, `i18n.ts` (dossier `i18n/` par sujet quand il est long, comme la 5E), `rules.fr.md`, `rules.en.md`, `logo.svg`, sa fiche. Le reste de l'appli ne connaît pas un système par son nom.
- Une fiche = un petit composant principal + ses parties dans `sheet/`. L'état et les actions communes (fiche lue, `patch`, jets) viennent de `sheet/sheetContext.ts` : `provideSheet` dans la fiche, `injectSheet()` dans les parties. Une partie ne lit pas les stores du chat.
- Style commun aux parties : `sheet/sheet.css` (ou `.scss`), pris par `<style scoped src="./sheet.css">`. Il est recopié dans chaque partie : n'y mettre que ce qui sert à plusieurs.
- Points d'extension : `core/GameSystemRegistry.ts` (`actorCatalog`, `combatReward`, `theme`…). En ajouter un plutôt qu'un `if (key === …)`.
- Textes : `useSystemI18n('<clé>')`. **La fiche enregistre des clés, jamais un libellé.** Un jet au chat s'écrit dans la langue de celui qui lance.
- Lire et écrire par `core/sheetAccess.ts`. Fiche `null` = valeurs par défaut du système.
- Un calcul présent au serveur et au front (PV, CA, initiative) se change **des deux côtés**.
- Suffixes de jet hors traduction : `·R:n` (Vestigia), `·S:n` (sous la valeur).

## 5E (`srd5e/`)

- Règles et termes : SRD 5.2.1, version française officielle. En cas de doute, le texte du SRD prime.
- `spells.ts`, `creatures.ts` et `texts/` sont générés ; leurs copies serveur aussi.
- Création guidée : `Srd5eWizard.vue` + une étape par composant dans `wizard/`, état dans `wizardContext.ts`.
- Les PX sont indicatifs : ils ne bloquent jamais la montée de niveau (choix de l'utilisateur).
