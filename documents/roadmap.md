# Noctaris — Roadmap & Vision produit

> Document vivant. Mis à jour au fil des sessions.  
> Dernière mise à jour : 1 juin 2026 (système de jeu Simple JDR ✅)

---

## Vision globale

Noctaris est un **outil de JDR complet** combinant deux axes :

1. **Table virtuelle** (VTT) — carte interactive, tokens, brouillard de guerre, temps réel multi-joueurs, murs/lumières dynamiques (à la Foundry VTT)
2. **Plateforme narrative** — gestion d'univers, timelines, lore public/privé, campagnes comme arcs narratifs dans un univers

Chaque utilisateur peut créer ses propres univers et inviter ses amis. Le système est **multi-tenant** : plusieurs groupes de JDR coexistent sur la même instance.

---

## Modèle de données cible (vision)

```
User (role: SuperAdmin | Admin | Player)
└── invitation system (token d'invitation, pas d'inscription libre)

IGameSystem (interface backend — pattern Strategy)
├── DndGameSystem       (D&D 5e)
├── DBZGameSystem       (Dragon Ball Z)
├── CoCGameSystem       (Call of Cthulhu)
├── HomebrewGameSystem  (système maison générique)
└── ...
Chaque système définit : characterSheetSchema, diceFormulas, combatRules

World (univers narratif)
├── parentWorldId? (relation optionnelle — univers alternatif/lié)
├── Timeline
│   └── TimelineEvent (date fictive, titre, description, isPublic)
├── Lore
│   └── LoreArticle (titre, contenu markdown, isPublic, tags, sourceCharacterId?)
├── Members → CampaignUserRole
└── Campaigns (arcs/périodes dans cet univers)
    ├── gameSystemId → GameSystem
    ├── Maps → MapStages → Tokens
    ├── Characters
    │   └── characterSheet (JSON — données selon le GameSystem)
    │   └── lore (bio/histoire du personnage, visible dans le Lore du monde)
    ├── ChatMessages
    └── JournalEntries (notes de session)

CharacterType
├── label, color, icon
└── usage : filtrage et organisation uniquement (pas de comportement)
```

---

## Roadmap active

### Phase 4.6 — Correctifs & Stabilisation ✅ COMPLÈTE

#### Lumières
- [x] **Option Afficher/Masquer lumières (MJ)** — toggle dans `GameToolDock` (sous-menu lumières). Icône invisible, source lumineuse reste active.

#### Tokens
- [x] **Ratio token — mise à jour temps réel** — `TokenSprite.ts` resize `imageSprite` si URL inchangée.
- [x] **Joueurs ne peuvent pas supprimer de tokens** — guard 403 backend (`TokenService.DeleteToken` vérifie rôle GameMaster via `CampaignRepository`).

#### Map Pin
- [x] **Pin masquée invisible côté joueur** — `PinLayer.ts` : skip `!isMJ && !pin.isVisibleToPlayers`.

#### Journal
- [x] **Journal privé invisible côté joueur** — `useRealtimeJournal.ts` filtre SignalR selon `isPublic` + `isMJ`.
- [x] **Journaux publics — ouverture** — entrée devenue publique via SignalR → `addEntry` si absente du store joueur.

#### Chat
- [x] **Couleurs personnalisées joueurs dans le chat** — `ChatMessageDto` expose `SenderUserId` (mappé depuis `UserId`) ; `senderColor()` fallback sur `senderUserId` si pas de character owner.

#### Paramètres de campagne
- [x] **Mise à jour dynamique sans rechargement** — `CampaignService.UpdateSettings` broadcast `CampaignSettingsChanged` SignalR ; handler frontend met à jour `currentCampaign.settingsJson`.
- [x] **Statut Pause sans overlay noir** — overlay pause = `background: transparent`, interactions bloquées sans fond noir.

#### Toolbar
- [x] **Bouton Fullscreen** — `toggleFullscreen()` → `document.requestFullscreen()` / `exitFullscreen()`.

---

### Phase 6 — Audio & ambiance ✅ COMPLÈTE

#### Audio d'ambiance par stage
- [x] **Champ `AmbientAudioFileId` + `AmbientAudioYoutubeUrl` sur `MapStage`** — migration `AddAmbientAudio`, persisté via `SaveMapStageConfig`
- [x] **Tab "Audio" dans `MapStageConfigDialog`** — 3 pills (Aucun / Fichier / YouTube), volume slider, preview thumbnail YouTube
- [x] **Fichier audio depuis la médiathèque** — `MediaExplorer` avec prop `accept="audio/*"`, upload mp3/ogg/wav/flac/m4a/aac/opus, icône audio à la place du thumbnail image
- [x] **Lien YouTube** — iframe YouTube Player API caché, lecture en boucle, volume synchronisé
- [x] **`useAmbientAudio.ts`** — HTML5 Audio pour fichiers (loop, volume), YouTube IFrame API (lazy-load singleton), `playStage` / `stopAll` / `setVolume`
- [x] **`GamePage.vue`** — watch `currentStage` → play/stop auto, watch `ambientVolume` → setVolume, cleanup `onBeforeUnmount`

#### Améliorations UI/UX audio (mai 2026)
- [x] **Fusion onglet Audio → Ambiance** — section "Son d'ambiance" intégrée dans l'onglet Ambiance, sous les réglages visuels (couleur/luminosité/saturation). Onglet Audio supprimé.
- [x] **Options audio conditionnelles** — volume et toggle boucle visibles uniquement si source ≠ Aucun
- [x] **Toggle "Lecture en boucle"** — champ `AmbientAudioLoop: bool` (migration `AddAmbientAudioLoop`, défaut `false` en DB). `useAmbientAudio.ts` lit `stage.ambientAudioLoop ?? true` pour HTML5 Audio (`loop`) et YouTube IFrame API (`loop`/`playlist` params). Persisté dans `SaveMapStageConfig`.

#### Phase 6.1 — Playlist MJ ✅ COMPLÈTE (mai 2026)

Panneau dédié dans la session de jeu permettant au MJ de gérer une file de lecture musicale indépendante du son d'ambiance. Les deux couches audio jouent simultanément avec des volumes séparés.

**Modèle de données :**
- Entité `Playlist` (campaignId, name, createdAt/updatedAt) — playlists liées à la campagne
- Entité `PlaylistTrack` (playlistId, order, title, sourceType: `file|youtube`, mediaFileId?, youtubeUrl?)
- Migration `AddPlaylist` — cascade delete Campaign → Playlist → PlaylistTrack

**Backend :**
- [x] Migration `AddPlaylist` — entités `Playlist` + `PlaylistTrack`, cascade delete
- [x] `GET|POST|PUT|DELETE /api/playlist/campaign/{id}` — CRUD playlists
- [x] `GET|POST|PUT|DELETE /api/playlist/{id}/tracks` + `POST /tracks/reorder` — CRUD pistes + réordonnage
- [x] `POST /api/playlist/campaign/{id}/play` + `/stop` — broadcast SignalR (pas de persistance état lecture)
- [x] SignalR : `PlaylistPlay(campaignId, track, loopTrack, loopPlaylist, originClientId)` + `PlaylistStop` via groupe `campaign:{id}`
- [x] `IGameClient` mis à jour (`PlaylistPlay`, `PlaylistStop`)

**Frontend :**
- [x] `GamePlaylistPanel.vue` — accessible MJ et joueurs
  - MJ : liste des playlists expandables, CRUD pistes (fichier/YouTube), bouton play par piste, stop, toggles boucle piste + boucle playlist
  - Joueurs : "En lecture" avec titre + badges boucle — pas de contrôle de file
  - Les deux : sliders volume local musique + ambiance (persistés `localStorage`)
- [x] `usePlaylistAudio.ts` — singleton module-level, HTML5 Audio + YouTube IFrame API (instance séparée de `useAmbientAudio`), `play(track, volume, loop, apiBase, onEnded)` / `stop` / `setVolume`
- [x] `useLocalAudioMix.ts` — refs `musicVolume` + `ambientVolume` persistées dans `localStorage`, réactives
- [x] `playlistStore.ts` — CRUD API + état lecture en cours (`currentTrack`, `isPlaying`, `loopTrack`, `loopPlaylist`)
- [x] `GamePage.vue` — SignalR `PlaylistPlay/Stop` → `usePlaylistAudio` + `playlistStore`, auto-advance MJ si `loopPlaylist`, cleanup `onBeforeUnmount`
- [x] Bouton `mdi-playlist-music` dans `GameToolbar.vue`

**Règle d'architecture :** `usePlaylistAudio` et `useAmbientAudio` sont deux composables indépendants instanciés séparément dans `GamePage.vue`. `useLocalAudioMix` est le seul point de contact entre les préférences joueur et les deux couches audio — aucun couplage direct entre elles.

- [x] **Streaming audio** — broadcast SignalR : MJ trigger play/stop → tous les joueurs jouent la même piste localement (commande + URL, pas de bytes streaming). Implémenté via système playlist.

### Phase 5 — Systèmes de jeu ✅ COMPLÈTE

**Architecture IGameSystem (pattern Strategy + Registry) :**
- `IGameSystem` interface : `Key`, `Label`, `Description`, `ComputeSheet(currentJson, patchJson)`, `GetDefense(sheetData)`
- `GameSystemRegistry` — découverte via DI, central lookup
- Enregistrement `Program.cs` : `AddSingleton<IGameSystem, SimpleJdrGameSystem>()` + `AddSingleton<GameSystemRegistry>()`
- `Campaign.GameSystemKey` (string, défaut `"simple-jdr"`)
- `Character.SheetData` (JSONB — structure propre à chaque système)
- `GET /api/gamesystems` — liste les systèmes disponibles
- `PUT /api/character/{id}/sheet` — validation + calcul via `ComputeSheet`

**Simple JDR (seul système implémenté) :**
- 4 stats : Force, Agilité, Esprit, Social (pool de 12 points)
- Stats dérivées : PV max (20 + Force×2), Défense (10 + Agi + bonus armure), Mana max
- Équipement : 4 armes (dague/épée/hache lourde/arc), 3 armures (légère/moyenne/lourde)
- 4 talents, 9 sorts, 8 techniques
- Formules de dés : initiative, attaque mêlée/distance, dégâts, attaque magique
- `SimpleJdrCharacterSheet.vue` — mode compact (barres HP/Mana) + mode full (stats cliquables pour /r, équipements, sorts)
- VFX bus (`vfxBus.ts`) pour les effets de combat

**Extension :** ajouter un système = créer `XxxGameSystem.cs` + l'enregistrer + créer `frontend/src/game-systems/xxx/` — zéro modification du code existant.

**Fichiers clés :**
- `backend/Noctaris/GameSystems/IGameSystem.cs`
- `backend/Noctaris/GameSystems/GameSystemRegistry.cs`
- `backend/Noctaris/GameSystems/SimpleJdrGameSystem.cs`
- `frontend/src/game-systems/index.ts`
- `frontend/src/game-systems/simple-jdr/SimpleJdrCharacterSheet.vue`
- `frontend/src/game-systems/simple-jdr/types.ts`
- `frontend/src/game-systems/simple-jdr/diceFormulas.ts`

---

### Phase 7 — Expérience de jeu avancée

- [x] **Météo sur la carte** — overlay pluie/neige/brouillard visuel sur le canvas Pixi.js, audio spatial, persistence DB, panneau redesigné ✅
- [x] **Mesure de distance** ✅ — outil règle sur la carte, calcul en cases. SVG overlay HTML (z-index garanti au-dessus du canvas Pixi). Click-drag pour mesurer, relâche pour effacer. Couleur = couleur joueur configurée dans la campagne. Scale-invariant (taille écran constante au zoom). **Partagé en temps réel** : SignalR `SendRuler/RulerUpdated`, règle distante affichée en pointillé avec nom+distance. Auto-clear mouseup + timeout 3s.
- [x] **Outil dessin éphémère** ✅ — bouton "Dessiner" dans `GameToolDock`. Click-drag = tracé libre freehand, couleur joueur. Broadcast `SendDrawing/DrawingReceived` via SignalR au mouseup. Auto-fade CSS 5s (3s plein → 2s fondu ease-in), supprimé DOM à 5s. Filtrage senderId (local + remote).
- [x] **Bouton main (outil sélection)** ✅ — `selectHand` emit dans GameToolDock, actif quand aucun outil activé. Clic réinitialise : rulerMode, drawingMode, wallMode, placingLight.
- [ ] **Macros** — raccourcis pour actions répétées (lancer un jet, appliquer un effet)

---

### Feature Walls — Améliorations prioritaires

#### Ergonomie & fluidité
- [x] **Placement plus fluide** ✅
  - **Click-drag** : mousedown pose l'anchor immédiatement, drag+release crée le mur en un geste (seuil 10px). Click-click reste disponible pour les segments en chaîne.
  - **Indicateur anchor** : point blanc + halo dans `WallLayer.ts` (visible quand un anchor est posé).
  - **Clic droit cancel segment** : en mode tracé avec anchor actif, clic droit annule le segment en cours (sans supprimer de mur). Sans anchor, clic droit supprime le mur sous le curseur.

#### Magnétisme & Snap
- [x] **Snap murs sur la grille** — toggle "Snap à la grille" dans le sous-menu Murs. Quand activé, endpoints (pose + drag) s'alignent sur les intersections de grille (`Math.round`). Corps de mur déplacé en bloc sans snap (intentionnel). ✅
- [x] **Murs magnétiques** ✅ — magnet toujours actif (seuil `min(gridSize × 0.4, 28px)`). Snape sur le **point le plus proche sur tout le segment** (endpoint ET corps du mur) via projection t∈[0,1]. Priorité sur grid snap. Indicateur violet (anneau + point) visible dans WallLayer. Anchor exclu des cibles pour éviter le snap sur le début du segment courant.

#### Fenêtres
- [x] **Ouverture/fermeture dynamique des fenêtres** ✅ — bouton bleu cliquable sur chaque fenêtre (hors préparation). Vision toujours transparente (fenêtre = verre). Collision : fermée bloque, ouverte laisse passer. WallLayer : alpha ×0.38 quand ouverte. Joueurs actifs peuvent ouvrir, MJ toujours. `wallStore.toggleDoor()` réutilisé.

#### Bug vision avec beaucoup de murs
- [x] **Cercle de vision disparaît avec fog actif + grand nombre de murs** ✅
  - Cause : `72 + 6×N_murs` vertices → earcut silencieux au-delà de ~196
  - Fix `visionRaycasting.ts` : filtrage spatial (`wallIntersectsCircle`) + STEP dynamique (`max(36, 140 - nearby×6)`)

#### Collision tokens
- [x] **Token bloqué avant le mur (gap jusqu'à une case)** ✅
  - Cause : grid-snap + `t <= 1` bloquait quand le coin TOUCHAIT le mur
  - Fix `wallCollision.ts` : `segmentsIntersectStrict` (t exclusif) + `clampMovementToWall` glisse le token sub-grid flush contre le mur au drag

---

### Feature Musique — Correctif audio multi-couches

**Matrice de comportement observé :**
- Ambiance fichier + Playlist fichier → ✅ simultané OK
- Ambiance YouTube seule → ✅ OK
- Playlist YouTube seule → ❌ ne démarre pas
- Ambiance YouTube + Playlist YouTube → ❌ clash
- Ambiance fichier + Playlist YouTube → ❌ YouTube playlist cassé

**Bugs à corriger :**
- [x] **YouTube playlist ne fonctionne pas** — `ytApiLoader.ts` partagé, deux players indépendants ✅
- [x] **Ambiance ne reprend pas au rechargement de page** — appel explicite dans `onMounted` après `game.init` + retry autoplay `pointerdown capture` ✅

---

### Feature Character

- [x] **Double-clic dans le panel character ouvre la config** — `@dblclick` sur `actor-item` dans `GameActorsPanel.vue` ✅

---

### Feature Media

- [x] **Drag & drop médias** — glisser-déposer depuis le bureau vers le panneau droit du MediaExplorer, overlay visuel, validation accept, upload dans le dossier courant ✅

---

### Feature Météo — Compléments

- [x] **Gestion du sens du vent** ✅ — compass 3×3 dans GameWeatherPanel (8 directions + reset défaut). `WeatherWindAngle float?` en DB. WeatherLayer : direction sin/cos depuis angle. Chaque type a un angle par défaut (pluie -12°, vent 90°, tempête sable -90°, etc.).
- [x] **Son météo non déclenché depuis le panel rapide** — watch sur `weatherType` (primitif) dans `GamePage.vue` pour capter les mutations in-place de `patchStageWeather` ✅

---

### Feature Fiche

- [x] **Fiches déplaçables (draggable)** — drag depuis le `dialog-header` en mode standard. `transform: translate` sur `.sheet-card`. Position persistée localStorage (`noctaris:sheet-dialog-pos`), restaurée au mount. Mode panel (`position: left`) non affecté. ✅

---

### Feature Portal

- [x] **Bug point de réapparition des portails** ✅ — `ReturnPortalId` stocké sur `StagePortal`. `TraversePortal` calcule la destination dynamiquement : portail retour → spawn point du stage cible → `TargetX/Y` fallback. Migration `AddPortalReturnPortalId`.
- [x] **Clic droit édition portail** ✅ — `@contextmenu` sur le portail → dialog pré-rempli. PUT si édition, POST si création. Reset `editingPortal` au cancel.
