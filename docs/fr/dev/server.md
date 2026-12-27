# Le serveur

`backend/Noctaris/` : ASP.NET Core sur .NET 10, EF Core et PostgreSQL.

## Les couches

```
Controllers/   vérifient l'accès, un par ressource
Services/      règles métier, un dossier par domaine
Repositories/  accès aux données
Entities/      entités EF, par domaine (espace de noms unique : Noctaris.Entities)
Data/Model/    relations et colonnes, un fichier par domaine
DTOs/          ce qui entre et sort
Mappers/       correspondances générées à la compilation (Mapperly)
Hubs/          le hub SignalR
GameSystems/   les systèmes de jeu
```

::: warning Un DTO diffusé vient d'une entité entièrement chargée
Une collection non chargée devient une liste vide, que le client prend pour la vérité : il efface alors ses données.
:::

## Les erreurs

`AppException(message, code)` va jusqu'à `GlobalExceptionHandler`, qui répond `{ "message": "…" }`, traduit si le client demande de l'anglais. Toute autre exception devient un 500 sans détail, et sa trace va dans les journaux.

## Les médias

`Services/Media/` et `Services/Storage/`.

- Les fichiers sont dans `uploads/`, la base garde leur chemin.
- Une image est ré-encodée avec SkiaSharp (ses métadonnées partent), et reçoit une miniature de 400 px.
- Types autorisés : `Helpers/MediaTypes.cs`. Jamais de HTML ni de SVG, qui peuvent porter un script.
- Chaque fichier compte pour le compte qui l'envoie. **Un nouveau chemin d'envoi** doit porter `[UploadRoom]`, puis passer par `IAccountStorage` : verrou, puis vérification de la taille réelle.
- Supprimer un univers, une campagne, une carte ou un personnage passe par `IMediaCleanup`, qui supprime aussi ses fichiers.

## Le cache

Ouvrir un niveau demande ses jetons, murs et lumières d'un coup : c'est un **instantané**. Avec Redis, il est gardé ; toute modification de son contenu doit l'invalider. Le plus souvent, la diffusion s'en charge.

## Configuration

`appsettings.json`, variables d'environnement (`Smtp__Host`) et `user-secrets`. `Helpers/SelfHosting.cs` adapte le tout à Docker : clé tirée au premier démarrage, adresse publique, refus de démarrer en ligne avec le mot de passe par défaut.

## Le mode démo

`Demo__Enabled=true` change une instance en démo publique : chaque visiteur reçoit sa propre table, sans compte, effacée après `Demo__TableMinutes` (180). **Jamais sur une instance où de vraies personnes jouent** : les envois de fichiers et les invitations y sont refusés à tous.

- `Services/Demo/`. Les tables sont préparées d'avance par l'administrateur de la démo (`docs/demo/keeper.mjs`, qui en garde quelques-unes prêtes), puis données par `POST /api/demo/start`.
- `[NotInDemo]` sur une route la refuse aux visiteurs. **À poser sur toute nouvelle route** qui envoie un fichier, relie deux comptes ou modifie un compte.
- Le nettoyage n'efface que les comptes dont l'adresse finit par `@demo.invalid`.
- Limites : `Demo__MaxTables` tables ouvertes (40), `Demo__StartsPerHour` par adresse (3), et un plafond d'écriture par visiteur (`DemoLimits`). Une table dont toutes les pages sont fermées part après `Demo__IdleMinutes` (30).
- `docker-compose.demo.yml` lance le tout à côté d'une instance ; ses réglages sont en tête du fichier.
