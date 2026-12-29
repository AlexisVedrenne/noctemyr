# Traduire

L'appli est en français et en anglais, avec **vue-i18n**. Le français est la source : une clé absente ailleurs s'affiche en français.

## Où sont les textes

| Quoi | Où |
|---|---|
| L'appli | `frontend/src/i18n/<langue>/`, un fichier par sujet ; l'écran de jeu dans `game/` |
| Les fiches | `game-systems/<clé>/i18n.ts` |
| Les règles des systèmes | `game-systems/<clé>/rules.<langue>.md` |
| Les messages du serveur | `backend/Noctaris/Localization/EnglishMessages.cs` ; `MessageTranslator.cs` pour ceux qui contiennent des valeurs |
| Les mails | `backend/Noctaris/Services/Auth/AccountMails.cs` |
| Ce site | `docs/<langue>/` |

Le premier mot d'une clé est son bloc : `login.title` est dans `export const login`. Pour `game.combatPanel.…`, c'est le deuxième.

## Corriger ou ajouter un texte

1. Ajoutez la clé dans le fichier du sujet, en `fr` **et** en `en`.
2. Lisez-la avec `t('bloc.cle')`.
3. `npx vue-tsc --noEmit`.

Pour un message du serveur, `node scripts/check-translations.mjs` dit ceux qui n'ont pas leur anglais.

Variables et pluriels :

```ts
tokenCount: '{count} jeton | {count} jetons',
```

```ts
t('game.encounterPanel.tokenCount', { count: 3 }, 3)
```

Évitez `|` et `@` dans un texte : vue-i18n leur donne un sens.

## Ajouter une langue

1. Copiez `i18n/en/` vers le code de la langue, par exemple `i18n/de/`, et traduisez.
2. Déclarez-la dans `i18n/index.ts`, et ajoutez le pack de langue de Quasar dans `composables/ui/useLocale.ts`.
3. Complétez les textes des systèmes de jeu et leurs règles : le contrôle des types montre ce qui manque.
4. Côté serveur, `MessageTranslator` ne connaît que l'anglais. Ouvrez une discussion avant de vous lancer.

## Le ton

Des phrases courtes, qui parlent de ce que la personne fait. Pas de jargon technique dans l'interface. Pour la 5E, les termes sont ceux du **SRD officiel** de chaque langue.
