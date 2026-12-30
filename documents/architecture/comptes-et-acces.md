# Comptes, accès et sécurité

> Qui peut faire quoi, et les comptes. Repris de l'ancien `CLAUDE.md` le 23 déc. 2026 ; si le code dit autre chose, le code a raison et ce fichier est à corriger.

## Contrôle d'accès

**Contrôle d'accès (nov 2026)** : `ICampaignAccessService` (`Services/Access/`) = source unique « membre / MJ » (rôle `CampaignUserRole` ou propriétaire du monde). Le hub refuse `JoinStage`/`JoinCampaign`/`RequestStageSnapshot` aux non-membres et ignore les `Send*` hors scène autorisée ; l'expéditeur des pings/règles vient de l'identité JWT, jamais du client.
Groupes (`HubGroups`) : `stage:{id}` / `campaign:{id}` + sous-groupes `:gm` et `:players`. **Toute donnée réservée au MJ doit être envoyée au sous-groupe `:gm`, jamais au groupe commun** (filtrer côté client ne protège rien). Appliqué : journal privé, épingles cachées non interactives (voir plus bas), **PV du combat masqués** (réglage `combat.showHpToPlayers` coupé ou `HpVisible` d'un participant : `:gm` reçoit tout, `:players` les participants à 0/0 ; réponses REST à un joueur = ses personnages seulement ; `CombatService.PlayersView` / `ForViewerAsync`, `RealtimeNotifier.ToCampaignSplit`).

**Ce que les joueurs reçoivent (26 déc. 2026)** : une **épingle cachée** n'est jamais envoyée, même cliquable ou à l'approche ; le client dit ce que fait le joueur (`POST mappin/stage/{id}/reveal` : jeton déplacé ou clic) et le serveur répond avec ce qu'il vient de trouver (position réelle du jeton, nombre de fois compté par joueur). Un **nom masqué** est remplacé par « ??? » (`HiddenNames`, personnages sans joueur seulement) dans les diffusions, l'instantané du niveau, les réponses REST et le combat (`CombatHpVisibility`) ; `ToCampaignSplit` et `StageSight` envoient deux versions. **Pas de liste emboîtée** : `CampaignDto` portait `maps`, `characters` et `messages` (donc l'historique du chat, jets secrets et chuchotements compris, envoyé à chaque membre par `GET campaign/{id}` et par chaque personnage) ; ces listes n'existent plus dans les DTO, chacune a sa route qui filtre. `access-control.mjs` cherche les secrets du MJ dans toutes les réponses faites à un joueur : y ajouter toute nouvelle route. Les **jetons hors de vue** ne sont pas envoyés non plus (29 déc. 2026, `carte-et-vision.md`) ; les murs et les lumières posées le restent, dit dans la doc publique (`gm/vision.md`).

**Fiche d'un personnage du MJ (sans joueur)** : jamais envoyée aux joueurs. `PlayersViews` (`Services/Character/`) est le seul endroit qui fabrique leur version (nom masqué, `sheetData` et `inventory` à null, `publicSheet` à la place) ; il sert aux réponses REST, à l'instantané du niveau et aux diffusions. `publicSheet` = `defense` (réglage `combat.showDefenseToPlayers`, allumé au départ) et `hpPercent` (Boss seulement) ; sa présence dit « fiche cachée », sur le personnage et sur le jeton qui a sa propre fiche. Côté client : `publicSheet()` / `readPublicSheet()` de `core/sheetAccess.ts`, à tester avant de lire une fiche qui n'est pas celle du joueur. PV en combat : ceux du participant ; `CombatHpMirror` les met à jour quand la fiche change hors du panneau Combat. `TokenSheetUpdated` part en deux versions, et est renvoyé quand le personnage change de main ou devient Boss. Un changement de réglage fait relire aux joueurs les jetons et le combat. Son **inventaire** : 403 pour un joueur, diffusé aux MJ. Les personnages de lore d'un univers sont servis sans fiche. La fiche d'un personnage de joueur reste la même pour tous.
**REST** : chaque contrôleur de contenu vérifie via `ICampaignAccessService` avant d'appeler le service. Règles : membre = lecture ; MJ = écriture (cartes, scènes, murs, lumières, portails, perso, dossiers, playlist, journal, épingles, export) ; joueur = ses propres persos/tokens (déplacer, conditions, garde-robe, inventaire, exploration, traverser un portail) + ouvrir/fermer portes et fenêtres non verrouillées (`SetDoorOpenAsPlayer`, seul `IsDoorOpen` change). Les références croisées (portail, token, don d'objet, ramassage) doivent rester dans la même campagne. Médias : seul le créateur renomme/supprime. Propriétaire d'un monde = toujours l'utilisateur du JWT. Test : `tests/integration/access-control.mjs` (base vide obligatoire).

## Statut de campagne

- **Statut de campagne appliqué côté serveur (nov. 2026)** — `PlayerActionScope` (`Services/Access/`) : actions carte (token, porte, portail, ramassage/don) = Active uniquement ; fiche/inventaire/garde-robe = Preparation ou Active ; exploration non bloquée ; MJ jamais bloqué. Vérifié dans `EnsureCanControlTokenAsync`/`EnsureCanControlCharacterAsync` (+ `EnsurePlayerCanActAsync`, `CampaignPlayState`). Réglage `PlayersCanMoveTokens` désormais appliqué côté serveur aussi (`isMove`). Les messages hub éphémères (ping, règle, dessin, parole) ne sont pas bloqués.

- États de campagne (Preparation/Active/Paused/Ended) — `PUT /api/campaign/{id}/status`, broadcast SignalR, dropdown MJ + badge card + overlay pause joueurs

## Membres d'une campagne

- **Membres d'une campagne** : retirer un membre ou changer son rôle ferme ses connexions à la campagne (sinon il garde les groupes, `:gm` compris, jusqu'à reconnexion). Le propriétaire du monde est listé `Owner`, jamais retiré ni rétrogradé (400) ; sa ligne de membre est créée à sa première couleur / ses premiers pronoms. Ajout par pseudo (`AddPlayerDto.Pseudo`), déjà membre = 409. Couleur `#RRGGBB`, pronoms ≤ 40, rôle connu, mode d'initiative `auto` / `manual`. Réglage « effets de statut » supprimé.

- **Invitation joueur campagne ✅** — `CampaignInvitation` (migration `AddCampaignInvitation`), lien d'invitation, `JoinCampaignPage.vue`. Admin : édition identité user, invitations étendues.

## Comptes

**Gestion des comptes :**
- `GET /api/user/profile` — profil connecté
- `PUT /api/user/profile` — modifier pseudo/prénom/nom
- `PUT /api/user/password` — changer mot de passe (vérifie l'ancien)
- `ProfileDialog.vue` — 3 onglets (profil, sécurité, stockage), accessible depuis le header

## Mot de passe oublié

**Reset mot de passe (Mailgun SMTP) :**
- `POST /api/auth/forgot-password` — envoie un email avec lien
- `POST /api/auth/reset-password` — consomme le token, met à jour le mdp
- Token stocké en DB (`PasswordResetToken`), TTL 1h, usage unique
- `ForgotPasswordDialog.vue` + `ResetPasswordPage.vue` + route `/reset-password`
- Config SMTP dans `appsettings.json` (host/port/user/password/fromName). `UseSsl` à `false` = connexion en clair puis chiffrée si le serveur le propose (port 587) ; sans `Username`, pas d'authentification

## Mails

Quatre mails (invitation, inscription, « vous avez déjà un compte », mot de passe), FR et EN, **un seul gabarit** aux couleurs de l'appli (28 déc. 2026).
- Textes : `Services/Auth/AccountMails.cs`, en texte simple. `MailRenderer` les échappe, les met dans le gabarit et ajoute une version sans HTML.
- Gabarit : `Services/Email/EmailTemplates/Mjml/Mail.mjml`. Après un changement, **`npm run build:emails`** à la racine (après `npm ci`) écrit `Html/Mail.html`, à ne pas modifier à la main.
- Bandeau (`frontend/public/mail-header.jpg`) : dessiné par `node scripts/mail-header.mjs` avec le nom et le logo, chargé depuis l'appli. **Pas dans le mail** : des messageries le montraient en pièce jointe (0.4.6). Image bloquée ou instance injoignable = le nom de l'appli à la place.
- Langue : celle de la page de la personne qui demande (`Accept-Language`) ; pour une invitation ou un lien envoyé par l'Admin, celle de l'administrateur.

## Invitations

**Système d'invitation :**
- `POST /api/auth/invitation` (SuperAdmin only) — génère un lien d'invitation
- `POST /api/auth/register/invitation` — inscription via token
- Email envoyé automatiquement si une adresse est fournie
- `RegisterPage.vue` + route `/register?token=...`

**Inscription libre (lot 10, déc. 2026)** : réglage de l'instance (`InstanceSettings`, une seule ligne ; `GET` / `PUT api/admin/settings`, SuperAdmin), **coupé par défaut**, impossible à activer sans serveur mail (400).
- `POST /api/auth/signup { email, campaignToken? }` : l'instance crée une `Invitation` **sans auteur** (`CreatedById` null, rôle `Player`, 24 h) et envoie son lien. Le compte n'existe donc qu'une fois l'adresse vérifiée ; la suite est l'inscription par invitation. `campaignToken` revient dans le lien (`&campaign=`) pour rejoindre la campagne ensuite.
- **La réponse ne dit jamais si l'adresse a déjà un compte** : un mail part dans les deux cas (« vous avez déjà un compte »), et une panne d'envoi rend 502 dans les deux cas.
- Activée sans limite d'espace, elle en pose une de 250 Mo par compte (`serveur.md`, « Espace disque »).
- Limites : 5 demandes par heure et par adresse IP (`auth-signup`), un mail par adresse toutes les 5 minutes.
- Couper le réglage annule aussi les liens déjà envoyés. Ces liens ne sont pas listés dans l'Admin ; les expirés sont effacés à la demande suivante.
- Écrans : interrupteur `AdminRegistration.vue` (Admin › Comptes) ; lien « Créer un compte » de la connexion, visible si c'est ouvert ; `SignupPage.vue` (route `/signup`) demande l'adresse, puis `RegisterPage.vue` finit l'inscription. Une invitation de campagne suit tout du long (`utils/campaignJoinPath.ts`) : `redirect` de la connexion → `?campaign=` → lien du mail → retour sur l'invitation après la première connexion.
- `GET /api/auth/signup/status` → `{ open }`, public. Service : `AccountInvitationService` (invitations et demandes), textes des mails dans `AccountMails` (section « Mails »).

## Rôles

**Rôles :**
- Remplacés par 3 rôles : `SuperAdmin`, `Admin`, `Player`
- Migration `ReplaceRoles` appliquée
- Tous les `[Authorize]` mis à jour dans les contrôleurs

## Premier lancement

**Bootstrap / premier lancement (revu déc. 2026) :**
- `POST /api/auth/bootstrap` — crée le premier SuperAdmin si aucun compte n'existe **et** avec le bon jeton de premier lancement (`IBootstrapToken`, singleton) : `Bootstrap:Token` de la config (`BOOTSTRAP_TOKEN` en Docker) sinon jeton aléatoire tiré au démarrage et écrit dans les journaux avec le lien `{FrontendUrl}/setup?token=…`, comparé en temps constant, oublié une fois le compte créé (mémoire seulement : un redémarrage en tire un autre). 403 sinon. `GET /api/auth/bootstrap/status` → `{ needed }`. Page « Premier lancement » `pages/auth/SetupPage.vue` (route publique `setup`) ; la connexion y renvoie tant que `needed`. Tests / CI : `Bootstrap__Token=bootstrap` (avant : champ `token` jamais vérifié, le premier visiteur d'une instance neuve pouvait la prendre)

## Revues de sécurité

- **Sécurité ✅** — audits de l'API et du front : tous les points trouvés sont corrigés, revue en nov. 2026. Revue nov. 2026 : contrôle d'accès hub + REST via `ICampaignAccessService` (voir section SignalR), endpoint `DebugRealtime` anonyme supprimé, refus de permission en **403 jamais 401** (le front déconnecte sur 401), dépendances patchées (0 vulnérabilité prod ; `Microsoft.Bcl.Cryptography` transitif épinglé en 10.0.16, déc. 2026). Politique mdp renforcée, CORS restreint (headers SignalR autorisés), rate-limit auth, IDOR fermés (worlds, media, campaign players), Mailgun et `JwtKey` de dev hors du dépôt (`dotnet user-secrets`, déc. 2026 ; CI : `Smtp__Host` injoignable, aucun mail envoyé), MIME/taille upload limités, JWT en query pour média.

- **Sécurité** — revue complète : hub SignalR (appartenance, groupes `:gm`/`:players`), contrôle d'accès sur tous les contrôleurs de contenu, endpoint debug supprimé, 403 au lieu de 401. Détail : section SignalR ci-dessus.
