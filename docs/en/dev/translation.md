# Translate

The app is in French and English, with **vue-i18n**. French is the source: a key missing elsewhere is shown in French.

## Where the texts are

| What | Where |
|---|---|
| The app | `frontend/src/i18n/<language>/`, one file per topic; the game screen in `game/` |
| The sheets | `game-systems/<key>/i18n.ts` |
| The rules of the systems | `game-systems/<key>/rules.<language>.md` |
| The server's messages | `backend/Noctaris/Localization/EnglishMessages.cs`; `MessageTranslator.cs` for those with values |
| The mails | `backend/Noctaris/Services/Auth/AccountMails.cs` |
| This site | `docs/<language>/` |

The first word of a key is its block: `login.title` is in `export const login`. For `game.combatPanel.…`, it is the second one.

## Fixing or adding a text

1. Add the key in the file of its topic, in `fr` **and** in `en`.
2. Read it with `t('block.key')`.
3. `npx vue-tsc --noEmit`.

For a server message, `node scripts/check-translations.mjs` lists those without their English.

Variables and plurals:

```ts
tokenCount: '{count} token | {count} tokens',
```

```ts
t('game.encounterPanel.tokenCount', { count: 3 }, 3)
```

Avoid `|` and `@` in a text: vue-i18n gives them a meaning.

## Adding a language

1. Copy `i18n/en/` to the code of the language, for example `i18n/de/`, and translate.
2. Declare it in `i18n/index.ts`, and add the Quasar language pack in `composables/ui/useLocale.ts`.
3. Complete the texts of the game systems and their rules: type checking shows what is missing.
4. On the server, `MessageTranslator` only knows English. Open a discussion before you start.

## The tone

Short sentences, about what the person is doing. No technical jargon in the interface. For 5E, the terms are those of the **official SRD** in each language.
