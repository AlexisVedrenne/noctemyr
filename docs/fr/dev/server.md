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
