# Temps réel (SignalR)

> Hub, groupes, événements et règles de diffusion. Repris de l'ancien `CLAUDE.md` le 23 déc. 2026 ; si le code dit autre chose, le code a raison et ce fichier est à corriger.

## Hub

Endpoint : `/api/hubs/game?access_token=...`
Groupes : `stage:{id}` et `campaign:{id}`

Méthodes client→serveur : `JoinStage`, `LeaveStage`, `JoinCampaign`, `LeaveCampaign`, `RequestStageSnapshot`

Événements serveur→clients :
- `TokenCreated/Updated/Deleted(stageId, TokenDto, originClientId)` : au MJ, tout ; à un joueur, seulement les jetons qu'il voit, par `StageSight` (groupe `stage:{id}:player:{userId}`). Pour lui, `Created` = arrivé en vue et `Deleted` = sorti de vue, sans origine : c'est souvent son propre pas qui les cause.
- `CharacterCreated/Updated/Deleted(campaignId, CharacterDto, originClientId)`
- `MapCreated/Updated/Deleted(campaignId, MapDto, originClientId)`
- `StageCreated/Updated/Deleted(..., MapStageDto, originClientId)`
- `StageTokensSnapshot(stageId, IEnumerable<TokenDto>)`
- `PingReceived(stageId, x, y, senderName, senderId, kind)` — `kind` = `ping` | `alert` | `focus` (focus = MJ seulement, sinon ramené à `ping` ; 1 ping / 250 ms par connexion) ; client→serveur `SendPing(stageId, x, y, kind)` (déc. 2026)
- `PlayerSpeaking(stageId, userId, tokenId, level)` / `PlayerStoppedSpeaking(stageId, userId)` — voix (niveau 1..3) ; client→serveur `SendSpeaking(stageId, tokenId, level)` (≤ 1 / 100 ms) / `SendStoppedSpeaking` ; « se tait » envoyé aussi par le serveur au `LeaveStage` et à la déconnexion (déc. 2026)
- `CursorMoved(stageId, userId, x?, y?)` — curseur en direct, aux **autres** connexions du niveau (`OthersInGroup`), ≤ 33 Hz par connexion ; `null` = sorti de la carte, toujours transmis et non compté ; envoyé aussi par le serveur à `LeaveStage` et à la déconnexion ; client→serveur `SendCursor(stageId, x?, y?)` (déc. 2026)
- `StageActivated(campaignId, MapStageDto, originClientId)`
- `CampaignPlayersChanged(campaignId)` — membres, rôles, couleurs ou pronoms changés : chaque page recharge la liste des joueurs (déc. 2026)
- `CampaignAccessRevoked(campaignId)` / `CampaignRoleChanged(campaignId)` — au sous-groupe `user:{id}` juste avant que le hub ferme ses connexions à la campagne (`GameHub.AbortCampaignConnections`) : retiré = la page quitte la partie ; nouveau rôle = reconnexion immédiate, il rejoint avec ce rôle (déc. 2026)
- `ConditionDefinitionSaved(ConditionDefinitionDto)` / `ConditionDefinitionDeleted(definitionId)` — à **toutes** les connexions (définitions communes à l'instance), déc. 2026

`originClientId` = header `X-Client-Id` pour éviter l'écho. Header absent → `string.Empty` dans les contrôleurs : **toujours diffuser** (la diffusion invalide aussi le cache snapshot).

## Ajouter un événement

Un fichier par domaine, avec les mêmes noms des deux côtés (jetons, personnages, épingles, objets de carte, cartes, chat, campagne, journal, combat, musique) :

1. `Hubs/GameHub.cs` : la méthode dans `IGameClient`.
2. `Services/Realtime/Contracts/IRealtimeNotifier.<Domaine>.cs` et `Notifier/RealtimeNotifier.<Domaine>.cs` : la méthode `Broadcast…`. Le fichier sans suffixe garde ce qui est commun (cache des instantanés, groupes).
3. `frontend/src/realtime/events/<domaine>.ts` : le type `on<Événement>` et sa ligne dans la liste du bas. Si la ligne manque, la vérification des types échoue. `true` = arguments passés tels quels ; une fonction complète ceux qui manquent.
4. Le composable qui l'écoute, dans `composables/realtime/`.

Ce qui n'est jamais enregistré (pings, curseurs, règle, dessins, présence, voix) est dans `events/live.ts` ; le hub l'envoie lui-même, sans `RealtimeNotifier`.

`frontend/src/realtime/RealtimeClient.ts` tient la connexion (reprise, groupes, envois) et `HandlerRegistry.ts` les abonnés. Les composants importent toujours `realtime` depuis `src/boot/realtime`.

## Connexion et reprise

- **Temps réel** : `realtime.status` (connected / reconnecting / disconnected), reconnexion sans fin, `realtime.resyncs` → `game.resync()` recharge tout après une coupure. `GameConnectionBanner`, `GameLoadState` (erreur / refus / carte vide).

- **Présence ✅** — MJ inclus dans la liste joueurs, sync au join.

- **Panneau joueurs connectés ✅ (juin 2026)** — `GameConnectedPlayersPanel.vue` fixe bottom-left : liste `campaign.currentPlayers`, avatar coloré, pseudo, nom du perso (via `characterStore.currentCharacters` — toujours dispo, indépendant des snapshots), pronoms, dot vert/gris. Rétractable. Présence temps réel via SignalR : `UserConnected/Disconnected` dans `IGameClient`, `_connectionCampaign ConcurrentDictionary` dans `GameHub` (broadcast au `JoinCampaign` + `OnDisconnectedAsync`). `connectedUserIds[]` dans `campaignStore`, handlers dans `useGameRealtimeHandlers`. `setupHandlers()` déplacé avant `realtime.start()` pour ne pas manquer le `UserConnected` propre au joueur.

## Optimisations

- **Optimisations temps réel ✅ (juin 2026)** :
  - `TokenUpdated` = payload delta `{id, x, y, rotation}` (pas le DTO complet)
  - Queue flush globale tokens : `_pendingUpdates + _flushTimer` unique dans `token.ts` → N drags = 1 flush `Promise.all` au lieu de N timers étalés
  - Rate-limit `SendRuler` serveur : 80ms min entre broadcasts par connexion (~12 Hz), `ConcurrentDictionary` nettoyé au disconnect
  - `StageSnapshot` SignalR : switch de scène envoie tokens+walls+lights en 1 event (`RequestStageSnapshot` → `StageSnapshot`). Remplace 2 appels REST séparés. Pins restent REST.

## Pings et curseurs en direct

- **Pings et curseurs en direct ✅ (18 déc. 2026, demande de l'utilisateur, recherches Foundry / Liveblocks / perfect-cursors)** — **Ping** (`composables/map/usePingSystem.ts`, `components/game/map/GameMapPings.vue`) : appui de **0,45 s** (`PING_HOLD_MS`, avant 1 s sans retour) avec une **jauge** sous le curseur (visible après 0,1 s : rien sur un clic bref ; déplacement > 12 px = glisser, annulé), puis ping net **à taille fixe à l'écran** (avant : 20rem dans la carte, suivait le zoom) : point qui rebondit, 3 ondes rapides décalées (attaque vive, jamais d'`ease-out` mou), nom au-dessus du point (le nom du curseur est dessous), 2,2 s. **Couleur du joueur** (`utils/playerColor.ts` : couleur de la campagne, sinon une couleur stable tirée de son id — même calcul partout, `inkOn` = texte lisible dessus). **Alt** = alerte (triangle rouge qui palpite) ; **Maj (MJ)** = « Regardez ici » (chevron, chaque écran se centre dessus via `focusPoint`) ; ping hors de la vue = **flèche au bord** (couche `map-pings-edge` au-dessus de la rangée du bas, sous le rail ; largeur utile mesurée jusqu'au rail à chaque ping), clic = centrer. Petit son synthétisé (`usePingSound`, WebAudio, volume Effets). Calques écran : pings z 600, curseurs 610, flèches 1060. Animations réduites = marques immobiles (classe liée, jamais `:global(html…)`). **Curseurs en direct** (`composables/map/useLiveCursors.ts`, `components/game/map/GameLiveCursors.vue`) : **tout le monde voit tout le monde, MJ compris** (choix de l'utilisateur) ; envoi ≤ 20 Hz + dernière position (`realtime.sendCursor`, sans attendre de réponse), seulement au-dessus de la carte (pas sur `.sg-hud`, menus, fenêtres), effacé en quittant la carte, à la perte du focus, au changement de niveau et au démontage ; affichage lissé par rAF (lissage exponentiel indépendant de la fréquence d'images, τ 70 ms ; transform seulement, pas de réactivité par image), fondu après 5 s immobile ; **petit point + nom à la couleur du joueur, opacité 0,6** (discret, choix de l'utilisateur : pas de flèche de souris). **Bouton de la barre du haut + touche P** (C est pris par le Chat) : masque les curseurs des autres **sur cet appareil** (`noctaris:show-cursors`) ; le sien reste envoyé. Pas sur le compagnon (pas de carte).

## Règle et dessin

- **Outils** : Échap quitte règle / dessin (`useRuler.exitTool`, aussi appelé par la main). Règle aimantée au centre des cases (Maj = libre), « 4,5 cases ». Diffusion règle : client ≤ 1 envoi / 90 ms + envoi différé de la dernière position ; le hub jette les envois à moins de 80 ms **sauf l'effacement** (coordonnées nulles). Un événement éphémère renvoyé à l'expéditeur (ping) est ignoré s'il vient de soi. Micro : `useSpeakingIndicators` (appel pendant le setup) relit le niveau à chaque prise de parole, anneau = jeton sélectionné du niveau sinon premier jeton du joueur, micro libéré au démontage, refus = message (voir « Voix — qui parle »).

- **Mesure de distance ✅ (juin 2026)** — Outil règle dans `GameToolDock` (bouton mdi-ruler). Click-drag → SVG overlay ligne + dots + label « 5 cases » (extrémités au centre des cases, Maj = libre). Couleur joueur. **Partagé en temps réel** : `SendRuler/RulerUpdated` SignalR, règle distante en pointillé + nom au-dessus. Effacement au mouseup (jamais jeté par le hub) + timeout 3s.
- **Outil dessin éphémère ✅ (juin 2026)** — Bouton mdi-brush dans GameToolDock, curseur crosshair. Click-drag = tracé freehand couleur joueur. Broadcast `SendDrawing/DrawingReceived` au mouseup. Fade CSS 5s (3s plein → 2s fondu ease-in), supprimé DOM à 5s. Composables : `useDrawingTool.ts`, `useSharedRuler.ts`.
- **Bouton main ✅ (juin 2026)** — Sélection par défaut dans GameToolDock (actif si aucun outil activé). Clic réinitialise : rulerMode, drawingMode, wallMode, placingLight.
