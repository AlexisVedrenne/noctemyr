# API Noctemyr

Détail : `documents/architecture/serveur.md`, `temps-reel.md`, `modele-donnees.md`, `comptes-et-acces.md`.

## Couches

- Contrôleur : vérifie l'accès, appelle le service, renvoie le DTO. Pas de `try/catch`.
- Service : règles métier. N'utilise pas `NoctarisContext` directement (exceptions : `MapExporter` / `MapImporter`, `CampaignAccessService`, `RealtimeNotifier`).
- Dépôt (`Repositories/`) : accès aux données.
- `Data/Model/` : relations et colonnes EF, un fichier par domaine ; `SeedData.cs` pour les lignes de départ.
- `Entities/` : rangées par domaine, **espace de noms toujours `Noctaris.Entities`**. Le changer ferait une fausse migration.

## Erreurs

- Lever `AppException(message, code)` : 404 introuvable, 403 refus, 400 invalide, 409 conflit. `GlobalExceptionHandler` fait le reste.
- Message en français, avec son anglais dans `Localization/EnglishMessages.cs` (ou `MessageTranslator.cs` s'il contient des valeurs) ; `node scripts/check-translations.mjs` trouve les oublis.

## DTO

- Déclarer la correspondance dans `Mappers/DtoMapper.cs` (Mapperly).
- **Un DTO diffusé vient d'une entité entièrement chargée.** Une collection non chargée devient une liste vide, et le client efface ses données.
- Un champ `string` attendu par le front ne devient pas `string?` sans rendre son schéma zod `nullable()`.
- Joueur envoyé aux membres : `OwnerDto`, jamais `UserDto` (email, rôles).

## Droits

- Membre = lecture, MJ = écriture, joueur = ses personnages et jetons. Une référence croisée reste dans la même campagne.
- Personnage partagé : le droit se juge dans la **campagne de l'action** (`campaignId`), pas dans celle d'origine.
- « Personnages de la campagne » : passer par `CharacterRepository`, jamais `c.Campaign.Id == X`. La version à lire ou écrire est choisie par `CharacterViewResolver` seul.
- Actions d'un joueur selon le statut de la campagne : `PlayerActionScope`.

## Temps réel

- Diffuser par `IRealtimeNotifier` (un fichier par domaine ; ajouter un événement : `documents/architecture/temps-reel.md`). Toujours diffuser, même sans en-tête `X-Client-Id`.
- **Un jeton ne part jamais au groupe des joueurs** : passer par `StageSight` (`Services/Sight/`), qui envoie à chacun ce qu'il voit. Ce qui change la vue (jeton, mur, vision, lumière, grille, brouillard) l'appelle depuis `RealtimeNotifier`.
- Ce qui change le contenu d'un niveau (jetons, personnages, états, murs, lumières) invalide son instantané.
- SignalR n'envoie pas les `null`.
- Identité de l'expéditeur : celle du JWT, jamais celle donnée par le client. Limiter la fréquence des messages éphémères.
- Initiative et dés : tirés par le serveur.

## Nouveau système de jeu

Classe `IGameSystem` + enregistrement dans l'injection ; sa ligne en base est créée au démarrage, sans migration.
