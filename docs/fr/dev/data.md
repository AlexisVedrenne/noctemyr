# Données et migrations

```
User ─► World ─► Campaign ─► Map ─► MapStage ─► Token
                    │                              │
                    ├──────► Character ◄───────────┘
                    ├──────► ChatMessage, JournalEntry, CombatSession…
                    └──────► CampaignUserRole (membres et rôles)
World ─► LoreArticle, TimelineEvent
MediaFolder ─► MediaFile
```

## La fiche

`Character.SheetData` est un `jsonb`. Le serveur n'en connaît pas la forme : il le confie au [système de jeu](/fr/dev/game-system), qui valide et calcule. Changer une fiche ne demande donc pas de migration.

`Character.TokensShareSheet` décide où elle vit :

- **vrai** : tous les jetons lisent celle du personnage ;
- **faux** : chaque jeton a sa copie dans `Token.SheetData`.

Dans le front, passez toujours par `game-systems/core/sheetAccess.ts`, qui choisit la bonne. L'inventaire suit le même principe.

## Les personnages partagés

Un personnage a une campagne d'**origine** et peut participer à d'autres (`CampaignCharacter`).

- « Les personnages de la campagne » : passez par `CharacterRepository`. Un filtre sur `c.Campaign.Id` en oublierait.
- La version à lire ou à écrire est choisie par `CharacterViewResolver`, et par lui seul.
- Les droits se jugent dans la campagne **où l'action a lieu**, donnée par `?campaignId=`.

## Changer le schéma

1. Modifiez l'entité dans `Entities/`, et ses relations dans `Data/Model/`.
2. Générez la migration :

   ```bash
   cd backend/Noctaris
   dotnet ef migrations add AddSomething
   ```

3. Relisez-la, surtout les suppressions et les valeurs par défaut des lignes existantes.

Elle s'applique au démarrage. Ne l'écrivez jamais à la main : EF compare un instantané du modèle, et l'écart se paierait à la migration suivante.

Les entités gardent toutes l'espace de noms `Noctaris.Entities`, quel que soit leur dossier : EF les identifie par lui.
