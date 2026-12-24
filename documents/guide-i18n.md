# Guide i18n — Noctemyr

Système de traduction basé sur **vue-i18n** (Composition API, `legacy: false`).

---

## Architecture

```
src/i18n/
  index.ts          — exporte { fr, en } + types SupportedLocale
  fr/               — traductions françaises (langue par défaut, source des types)
    index.ts        — rassemble les blocs (`common`, `login`, `campaign`…)
    common.ts, layout.ts, account.ts, campaign.ts, world.ts, character.ts, notify.ts…
    game/           — la partie (`game.*`) : son index.ts, puis chat.ts, combat.ts, pins.ts, music.ts…
  en/               — traductions anglaises : mêmes fichiers, mêmes clés
src/boot/i18n.ts    — initialisation : détection locale + Quasar lang
src/composables/ui/useLocale.ts  — toggle langue depuis n'importe quel composant
```

**Où est une clé ?** Le premier mot est le nom du bloc : `login.title` est dans `export const login`. Pour `game.*`, c'est le deuxième : `game.combatPanel.…` est dans `export const combatPanel` (`game/combat.ts`). L'`index.ts` dit de quel fichier vient chaque bloc.

**Ajouter un bloc** : l'exporter depuis le fichier de son sujet, en `fr` et en `en`, puis l'ajouter à l'import et à l'objet des deux `index.ts`. Un bloc non listé dans l'index n'existe pas pour `t()`.

---

## Logique de détection de langue (boot)

Ordre de priorité :
1. `localStorage['noctaris_locale']` — choix manuel persisté
2. `navigator.language` (2 premiers caractères) — langue navigateur
3. `'fr'` — fallback

Si la langue détectée n'est pas dans `SUPPORTED_LOCALES`, fallback `fr`.  
Les clés manquantes dans une locale tombent automatiquement sur `fr` (fallbackLocale).

---

## Ajouter le toggle dans un composant (ProfileDialog, header…)

```vue
<script setup lang="ts">
import { useLocale } from 'src/composables/ui/useLocale';

const { locale, setLocale, SUPPORTED_LOCALES } = useLocale();
</script>

<template>
  <q-btn-toggle
    :model-value="locale"
    :options="[
      { label: 'FR', value: 'fr' },
      { label: 'EN', value: 'en' },
    ]"
    @update:model-value="setLocale"
  />
</template>
```

---

## Migrer un composant — étapes

### 1. Ajouter les clés dans le fichier du sujet, sous `fr/`

Structure imbriquée recommandée : `page.composant.clé`

```ts
// fr/account.ts
export const login = {
  title: 'Connexion',
  emailLabel: 'Adresse email',
  passwordLabel: 'Mot de passe',
  submitBtn: 'Se connecter',
  forgotPassword: 'Mot de passe oublié ?',
};
```

### 2. Ajouter les mêmes clés dans le même fichier, sous `en/`

```ts
// en/account.ts
export const login = {
  title: 'Login',
  emailLabel: 'Email address',
  passwordLabel: 'Password',
  submitBtn: 'Sign in',
  forgotPassword: 'Forgot password?',
};
```

### 3. Mettre à jour le composant Vue

**Dans `<script setup>`** :
```ts
import { useI18n } from 'vue-i18n';
const { t } = useI18n();
```

**Dans le template** — remplacer les chaînes françaises hardcodées :
```html
<!-- Avant -->
<div>Connexion</div>
<q-input label="Adresse email" />
<q-btn label="Se connecter" />

<!-- Après -->
<div>{{ $t('login.title') }}</div>
<q-input :label="$t('login.emailLabel')" />
<q-btn :label="$t('login.submitBtn')" />
```

**Dans `<script setup>` pour les strings dynamiques** :
```ts
// Avant
const errorMsg = 'Email invalide';

// Après
const errorMsg = computed(() => t('login.errors.invalidEmail'));
// ou directement dans le template : {{ $t('login.errors.invalidEmail') }}
```

---

## Conventions de nommage des clés

| Contexte | Pattern | Exemple |
|----------|---------|---------|
| Page entière | `pageName.clé` | `login.title` |
| Composant réutilisable | `componentName.clé` | `mediaExplorer.uploadBtn` |
| Panneau de jeu | `game.panelName.clé` | `game.combat.startSession` |
| Actions communes | `common.clé` | `common.save`, `common.cancel`, `common.delete` |
| Erreurs API | `errors.clé` | `errors.unauthorized`, `errors.networkError` |
| Notifications | `notify.clé` | `notify.saveSuccess`, `notify.deleteConfirm` |

Mettre les **actions et labels communs** dans `common.*` en premier — réutilisables partout.

---

## Traduire hors composant (stores, composables, boot)

`useI18n()` n'est utilisable que dans `setup`. Ailleurs, importer le helper :

```ts
import { t } from 'src/plugin/i18n';

notify.doneNotify(t('notify.inventory.added'));
notify.errorNotify(t('errors.http', { status: error.response?.status ?? '' }));
```

`t` renvoie la clé brute si i18n n'est pas encore initialisé (boot). Clés génériques : `errors.unknown`, `errors.generic`, `errors.http`. Notifications par domaine : `notify.<domaine>.<clé>`.

---

## Ajouter une nouvelle langue (ex: espagnol)

1. Copier le dossier `src/i18n/fr/` en `src/i18n/es/`, traduire
2. Importer dans `src/i18n/index.ts` :
   ```ts
   import es from './es';
   export default { fr, en, es };
   export type SupportedLocale = 'fr' | 'en' | 'es';
   export const SUPPORTED_LOCALES: SupportedLocale[] = ['fr', 'en', 'es'];
   ```
3. Ajouter dans `QUASAR_LANG_MAP` dans `boot/i18n.ts` ET `useLocale.ts` :
   ```ts
   es: () => import('quasar/lang/es'),
   ```
4. C'est tout. Les clés manquantes tombent sur `fr` automatiquement.

> Liste des lang packs Quasar disponibles : `node_modules/quasar/lang/`

---

## Interpolation (variables dans les traductions)

```ts
// fr/campaign.ts
export const campaign = {
  welcomePlayer: 'Bienvenue, {name} !',
  tokenCount: '{count} token | {count} tokens',
};
```

```html
<!-- Variable simple -->
{{ $t('campaign.welcomePlayer', { name: player.name }) }}

<!-- Pluriel (vue-i18n plural pipes) -->
{{ $t('campaign.tokenCount', tokenList.length) }}
```

---

## Ordre de migration recommandé

Commencer par les composants les plus visibles et réutilisables :

1. **`common.*`** — labels partagés : Sauvegarder, Annuler, Supprimer, Confirmer…
2. **`LoginPage.vue`** — page d'entrée, peu de clés
3. **`ProfileDialog.vue`** — contient aussi le toggle langue
4. **`HomePage.vue`**
5. Panneaux de jeu un par un (`GameCombatPanel`, `GameJournalPanel`…)

Ne pas chercher à tout migrer en une fois. Un composant par session suffit.

---

## Textes des systèmes de jeu (fiches)

Les fiches ne sont pas dans `i18n/fr` / `i18n/en` : chaque système a son `game-systems/<clé>/i18n.ts` (fr + en), fusionné sous `systems.<clé>.*` à l'enregistrement, lu par `useSystemI18n(clé)` → `st('…')`. Quand il devient trop long, c'est un dossier `i18n/` (5E : `i18n/fr/spells.ts`, `i18n/en/spells.ts`…) ; ses fichiers sont fusionnés à plat, donc une clé n'existe que dans un seul fichier. Détail : `game-systems-architecture.md` § 2.5 bis.

---

## Vérifier les clés manquantes

vue-i18n loggue dans la console les clés non trouvées :
```
[vue-i18n] Not found 'login.title' key in 'en' locale messages.
```

En dev, fallback silencieux sur `fr`. En prod, même comportement — aucun crash.
