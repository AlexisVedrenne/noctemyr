# Data and migrations

```
User ─► World ─► Campaign ─► Map ─► MapStage ─► Token
                    │                              │
                    ├──────► Character ◄───────────┘
                    ├──────► ChatMessage, JournalEntry, CombatSession…
                    └──────► CampaignUserRole (members and roles)
World ─► LoreArticle, TimelineEvent
MediaFolder ─► MediaFile
```

## The sheet

`Character.SheetData` is a `jsonb`. The server does not know its shape: it hands it to the [game system](/dev/game-system), which validates and computes. So changing a sheet needs no migration.

`Character.TokensShareSheet` decides where it lives:

- **true**: every token reads the character's;
- **false**: each token has its copy in `Token.SheetData`.

In the front end, always go through `game-systems/core/sheetAccess.ts`, which picks the right one. The inventory works the same way.

## Shared characters

A character has a campaign of **origin** and can take part in others (`CampaignCharacter`).

- "The characters of the campaign": go through `CharacterRepository`. A filter on `c.Campaign.Id` would miss some.
- The version to read or write is chosen by `CharacterViewResolver`, and by it alone.
- Rights are judged in the campaign **where the action takes place**, given by `?campaignId=`.

## Changing the schema

1. Change the entity in `Entities/`, and its relations in `Data/Model/`.
2. Generate the migration:

   ```bash
   cd backend/Noctaris
   dotnet ef migrations add AddSomething
   ```

3. Read it, especially deletions and the default values given to existing rows.

It is applied on startup. Never write it by hand: EF compares a snapshot of the model, and the gap would be paid for at the next migration.

All entities keep the `Noctaris.Entities` namespace, whatever their folder: EF identifies them by it.
