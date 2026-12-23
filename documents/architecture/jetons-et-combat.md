# Jetons, combat et états

> Jetons, initiative, rencontres, torche, Boss, états visuels. Repris de l'ancien `CLAUDE.md` le 23 déc. 2026 ; si le code dit autre chose, le code a raison et ce fichier est à corriger.

## Jetons

- **Jetons** : numérotés par personnage (`utils/tokenLabel.ts`, « Gobelin 2 ») ; menu radial nommé (Fiche, Conditions, Garde-robe, Retirer). Fenêtres verrouillables comme les portes.

- **Générateur de jeton (déc. 2026)** : `TokenStampDialog.vue` (onglet Apparence, « Créer un jeton »). Tout dans le navigateur : images chargées en blob via l'API (pas de canvas « tainted »), cercle centré dans une image au format du jeton (hauteur 400 px, largeur au ratio, max 1200), cadres aucun / simple / double / doré / pointillé, fond facultatif ; PNG dans le dossier de la garde-robe sinon « Jetons » (créé une fois, réutilisé si l'envoi échoue), posé dans le formulaire.

## Combat

- `GameCombatPanel.vue` — ✅ complet : tracker initiative, start/end session, participants, HP bar MJ, join dialog joueur (d20), SignalR realtime, ordre du tour par glisser-déposer MJ (`PUT .../participants/order`, change `Order` pas l'initiative, le tour courant suit son participant). Dégâts / soins : `POST .../combat/{sessionId}/hp` (`participantIds`, `amount`, `kind` damage|heal) — MJ sur tous, joueur sur ses persos même si `playersCanEditCharacters` est faux ; PV bornés 0..max, écrits dans la fiche (via `IGameSystem.GetHp/GetHpPatch`, `pvCurrent`/`pvMax` par défaut) + miroir participant ; trace chat type 4 (publique) ou 5 (MJ + auteur si PV masqués). UI : sélection par cases à cocher + `CombatHpDialog` (montant, Dégâts/Soin ; fixer directement = MJ, une cible).

- **Initiative** : toujours tirée par le serveur (`IGameSystem.InitiativeDie` / `GetInitiativeBonus`, miroir des adapters front) ; jamais une valeur envoyée par un client. Réglage `combat.initiativeMode` : `auto` = les jetons des joueurs du niveau entrent au démarrage, `manual` = bouton « Lancer l'initiative ». Jet au chat : public pour un PJ, MJ seul pour un PNJ. Participant nommé comme sur la carte (« Gobelin 2 »).

## Jets secrets

- **Jets secrets (`/sr`)** : résultat (type 2) pour l'auteur et les MJ ; notification « résultat masqué » (type 3, enregistrée) pour les autres joueurs seulement (sous-groupe `:players`).

## Rencontres

- **Rencontres** : le serveur place les jetons invoqués (`EncounterFormation` : case cliquée, bloc compact de cases entières, sans chevauchement, dans le niveau) ; 1 à 20 jetons par entrée (`EncounterService.MaxTokensPerEntry`, même limite dans la fenêtre). Colonnes `OffsetX/OffsetY` de `EncounterTemplateEntry` inutilisées (retirées des DTO).

**Templates de rencontres — architecture clé :**
- `EncounterTemplate` (campaignId, name) + `EncounterTemplateEntry` (characterId, count 1..20 ; offsetX/offsetY inutilisés)
- Spawn : le client envoie le point cliqué, le serveur (`EncounterFormation.Pack` / `Place`) range tous les jetons sur des cases entières (emprise arrondie à la case supérieure), bloc presque carré centré sur la case cliquée, gardé dans le niveau
- Tokens spawned ajoutés directement au tokenStore côté MJ (SignalR filtre les événements propres)
- `GameEncounterPanel.vue` émet `startSpawning(templateId)` → bandeau `GameStatusOverlays` (même modèle que le mode don), Échap annule, échec = mode gardé
- Coordonnées spawn : `(clientX - rect.left - pan.x) / zoom` (pan exposé depuis usePanZoom)

## Torche et Boss

**Torche et Boss (16 déc. 2026)** — **Torche** : `PUT character/{id}/light` `{ enabled }` ne change que `LightEnabled` (MJ ou joueur propriétaire, même fiches verrouillées ; version de la campagne via `CharacterViewResolver`, diffusion `CharacterUpdated`) ; front `composables/map/useTokenTorch.ts` (`hasTorch` = portée de lumière > 0, `toggleTorch` immédiat puis retour arrière si refus), bouton dans `GameTokenBar` (`aria-pressed`) et `TokenRadialMenu`, touche **L**. **Boss (revu par l'utilisateur le 16 déc.)** : **réglage du personnage** `Character.IsBoss` (configuration, onglet Général, section « Côté joueurs » ; champ séparable d'un personnage partagé ; passe par `PUT character` et `CharacterUpdated`, plus de route ni d'événement propre). `GameBossBars.vue` en tête de la colonne du haut, affichée **seulement pendant un combat** : une barre par jeton d'un personnage Boss **participant au combat** (`utils/bossTokens.ts` `bossTokensInCombat`, ordre du tour, jetons du niveau affiché), **vu ou non** ; proportion de PV lue dans la fiche du jeton (`tokenSheet` + `adapter.getHp`, jamais les nombres), nom masqué = « ??? », à 0 PV barre vide + nom barré jusqu'à sa sortie du combat, éclat `useHpFlash`.

## États visuels

- Statuts visuels tokens — ✅ complet : backend (entités, migration `AddTokenConditions`, CRUD `/api/admin/conditions`, endpoints token, SignalR), frontend (GameToken aura/ring/badges, TokenRadialMenu.vue, conditionStore, GamePage câblé, realtime), UI admin (onglet "Conditions" dans `/admin`, tableau CRUD, color picker natif, preview icône live, aura size conditionnelle).

**Deux entités :**

```
ConditionDefinition
- Id, Key (string unique — stable pour IGameSystem Phase 5), Label
- IconMdi (string), Color (hex)
- AnimationType : none | pulse | glow | shake | flash | rotate
- AnimationSpeed : slow | normal | fast
- ShowAura (bool), AuraSize : small | medium | large

TokenCondition (jointure Token ↔ ConditionDefinition)
- Id, TokenId FK, ConditionDefinitionId FK
- Source? string, Duration? int (null = permanent), AppliedAt
```

**Backend :**
- Migration `AddTokenConditions`
- Admin CRUD : `GET|POST|PUT|DELETE /api/admin/conditions`
- Token : `POST /api/token/{id}/conditions`, `DELETE /api/token/{id}/conditions/{conditionId}`
- `TokenDto` embarque `ICollection<TokenConditionDto>` (avec `ConditionDefinition` incluse)
- SignalR : `ConditionAdded(stageId, tokenId, dto)` + `ConditionRemoved(stageId, tokenId, conditionId)`
- `conditionKey` = string opaque, pas de validation liste → compatible IGameSystem Phase 5

**Frontend :**
- Visuels rendus en Pixi dans `TokenSprite.ts` (aura, anneau, badges, animations selon `AnimationType` / `AnimationSpeed`). L'ancienne version CSS `GameToken.vue` n'existe plus depuis la migration Pixi (Phase 4).
- `conditionStore` Pinia — charge définitions au boot
- Settings admin : tableau CRUD ConditionDefinition, color picker, icon picker mdi, vitesse animation

## Menu radial

**Radial menu token (Foundry-style) :**
- Clic droit sur token → menu radial autour du token (HTML/CSS positionné absolument, centré sur token)
- MJ : tous les tokens ; Joueur : uniquement ses tokens owned (`token.character.owner.id === currentUserId`)
- Items disposés en arc/cercle autour du token via `transform: rotate + translate`
- Fermeture : clic dehors ou Escape
- Item "Conditions" (icône mdi-shield-star) → ouvre un sub-panel (liste des conditions disponibles)
  - Conditions actives sur le token = surlignées/cochées
  - Clic = toggle (POST si absente, DELETE si présente)
  - Position sub-panel : ancré à côté du radial menu
- Autres items futurs : supprimer token, configurer, etc.
- Composant dédié `TokenRadialMenu.vue` — reçoit `token`, `isMJ`, `currentUserId`, `conditions`, `tokenConditions`
