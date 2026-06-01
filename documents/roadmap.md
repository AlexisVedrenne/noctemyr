# Noctaris — Roadmap & Vision produit

> Document vivant. Mis à jour au fil des sessions.  
> Dernière mise à jour : 1 juin 2026 (Phase 7 — météo ✅ complète, murs prioritaires en cours)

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

### Phase 7 — Expérience de jeu avancée

- [x] **Météo sur la carte** — overlay pluie/neige/brouillard visuel sur le canvas Pixi.js, audio spatial, persistence DB, panneau redesigné ✅
- [ ] **Mesure de distance** — outil règle sur la carte, calcul en cases ou unités selon le système
- [ ] **Macros** — raccourcis pour actions répétées (lancer un jet, appliquer un effet)

---

### Feature Walls — Améliorations prioritaires

#### Ergonomie & fluidité
- [ ] **Placement plus fluide** — revoir l'outil de pose des murs pour le rendre plus simple et intuitif à utiliser

#### Magnétisme
- [ ] **Murs magnétiques** — lorsqu'un endpoint de mur est proche d'un autre endpoint, il s'aligne automatiquement afin d'éviter les micro-espaces invisibles à l'œil nu

#### Fenêtres
- [ ] **Ouverture/fermeture dynamique des fenêtres** — les fenêtres peuvent être ouvertes ou fermées comme les portes (état persisté, impact sur vision et collision)

#### Bug vision avec beaucoup de murs
- [ ] **Cercle de vision disparaît avec fog actif + grand nombre de murs** — le polygone de vision devient invisible au-delà d'un certain seuil de murs. Piste : earcut / raycasting Pixi sature quand trop d'intersections à calculer. Corriger sans régresser le raycasting existant.
  - Déjà apparu mais pas reproduit avec autant de murs lors des tests précédents
  - Voir `visionRaycasting.ts` — STEP = π/36, limite ~150 vertices ; investiguer si le vrai problème est le nombre de segments murs passés au raycasting

#### Collision tokens
- [ ] **Zone de collision trop épaisse** — le blocage doit correspondre précisément à l'épaisseur réelle du trait du mur, pas à une hitbox plus large

---

### Feature Musique — Correctif audio multi-couches

**Matrice de comportement observé :**
- Ambiance fichier + Playlist fichier → ✅ simultané OK
- Ambiance YouTube seule → ✅ OK
- Playlist YouTube seule → ❌ ne démarre pas
- Ambiance YouTube + Playlist YouTube → ❌ clash
- Ambiance fichier + Playlist YouTube → ❌ YouTube playlist cassé

**Bugs à corriger :**
- [ ] **YouTube playlist ne fonctionne pas** — `usePlaylistAudio` et `useAmbientAudio` partagent la même instance YouTube IFrame API (singleton module-level). La playlist ne peut pas instancier son propre player. Fix : deux instances IFrame API isolées (deux `<div>` conteneurs distincts, deux players indépendants).
- [ ] **Ambiance ne reprend pas au rechargement de page** — `useAmbientAudio` ne rejoue pas au mount si le stage est déjà chargé. Probablement le watch `currentStage` ne se déclenche pas au refresh (valeur déjà présente). Fix : jouer également au `onMounted` si `currentStage` existe déjà.

---

### Feature Character

- [ ] **Double-clic dans le panel character ouvre la config** — `GameActorsPanel.vue` : double-clic sur une entrée de personnage → ouvre `CharacterConfigDialog` directement (sans passer par le token sur la carte)

---

### Feature Media

- [ ] **Drag & drop médias** — support du glisser-déposer de fichiers depuis le bureau/explorateur vers la médiathèque pour upload

---

### Feature Météo — Compléments

- [ ] **Gestion du sens du vent** — direction du vent paramétrable (affect l'orientation des particules pluie/neige)
- [ ] **Son météo non déclenché depuis le panel rapide** — quand on applique une météo via le panel rapide (non les settings), l'audio ne démarre pas. Fonctionne correctement via les settings. Corriger pour uniformiser le déclenchement audio dans les deux chemins.

---

### Feature Fiche

- [ ] **Fiches déplaçables (draggable)** — les fenêtres/dialogs de fiche personnage peuvent être déplacées librement à l'écran

---

### Feature Portal

- [ ] **Bug point de réapparition des portails** — corriger le calcul/application du point de spawn côté portail de destination
