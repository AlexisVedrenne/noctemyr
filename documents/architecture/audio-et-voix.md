# Audio et voix

> Ambiance, playlist, effets, voix. Repris de l'ancien `CLAUDE.md` le 23 déc. 2026 ; si le code dit autre chose, le code a raison et ce fichier est à corriger.

## Architecture audio

**Architecture audio (mai 2026) :**
- `useAmbientAudio.ts` — audio ambiance par stage (HTML5 Audio + YouTube IFrame API)
- `usePlaylistAudio.ts` — playlist MJ (instance YouTube séparée de l'ambiance)
- `useLocalAudioMix.ts` — seul point de contact entre préférences joueur et les couches audio : `musicVolume`, `ambientVolume`, `weatherVolume`, `sfxVolume`
- **Sons libres (18 déc. 2026, open source)** — les anciens fichiers venaient de Pixabay (licence qui interdit de redistribuer le fichier : retirés, copie hors dépôt dans `projets/noctaris-sons-pixabay/`). Choisis à l'oreille par l'utilisateur sur une page d'écoute. **Fichiers** (`public/sounds/`, liste, sources et licences dans `public/sounds/README.md` + `NOTICE.md`) : portes bois / métal / cellule / pierre et dés = **CC0** (Kenney, OpenGameArt), tonnerre = **CC-BY 4.0** (Gregor Quendel, crédit obligatoire), tous en MP3 (normalisés, fondus courts). **Générés dans le navigateur** (`src/audio/` : `synthCore.ts` contexte unique repris au premier geste, bruits blanc / rose / brun, filtres, `wander`, `every`, réverb par voix) : **toutes les boucles de météo** (`weatherSynth.ts` : pluie = bruit filtré + gouttes « bulles » de 8-25 ms, vent = bruit brun passe-bande qui erre, blizzard / sable / cendre = souffle, grains, braises ; **neige et brouillard ont enfin un son**, l'orage n'a pas de tonnerre propre : le fichier est joué à chaque éclair — décodé une fois en WebAudio, lu **à partir de 1,7 s** (le fichier s'ouvre sur 1,85 s de grondement faible) et **0,1 à 0,5 s après l'éclair** : avant, 0,4 à 3 s de délai voulu + l'ouverture du fichier + un `new Audio()` à chaque coup = son 2 à 5 s après l'éclair, retour de l'utilisateur) et la **porte magique** (`doorSynth.ts`, arpège). `useWeatherAudio` garde son API (`play`, `stopAll`, `setVolume`, `playThunder`). **Règle : tout nouveau son = CC0 ou CC-BY (crédit dans `public/sounds/README.md` et `NOTICE.md`), ou généré ; jamais Pixabay, Mixkit ni pack « libre de droits » qui interdit la redistribution.**
- Modèle broadcast : MJ trigger play/stop via REST → SignalR `PlaylistPlay/Stop` → chaque joueur joue localement
- `stores/playlist.ts` — état lecture en cours + CRUD API
- **⚠️ Piège watches audio (corrigé juin 2026)** — ne jamais watcher `map.currentStage` (objet entier) pour déclencher audio : chaque `StageUpdated` SignalR remplace la référence → `stopAll()` sans reprise. Watcher `[id, ambientAudioFileId, ambientAudioYoutubeUrl]` pour l'ambiance, `id` seul pour la météo. Le watch `weatherType` existant gère les changements en cours de scène.

- **Bug audio coupures ✅ (juin 2026)** — `watch(() => map.currentStage, ...)` dans `GamePage.vue` remplacé par watches sur primitives : `[id, ambientAudioFileId, ambientAudioYoutubeUrl]` pour l'ambiance, `id` pour la météo. L'audio ne coupe plus sur `StageUpdated` non-audio (jour/nuit, brouillard, grille…).

- **Volume SFX ✅ (juin 2026)** — `sfxVolume` ajouté dans `useLocalAudioMix.ts` (localStorage `noctaris_sfx_volume`, défaut 0.7). `useDoorSound.ts` et `useDiceSound.ts` utilisent `toAudioVolume(sfxVolume.value)` au lieu d'un volume hardcodé. Slider "Effets" (orange) ajouté dans `GamePlaylistPanel.vue`. Tout nouveau SFX one-shot doit importer `sfxVolume` depuis `useLocalAudioMix`.

## Son d'ambiance

- Audio d'ambiance par stage : `AmbientAudioFileId` + `AmbientAudioYoutubeUrl` sur `MapStage`
- `useAmbientAudio.ts` — HTML5 Audio (fichiers) + YouTube IFrame API (lazy singleton), `playStage/stopAll/setVolume`
- Toggle boucle : `AmbientAudioLoop: bool`, migration `AddAmbientAudioLoop`
- Section "Son d'ambiance" fusionnée dans onglet Ambiance de `MapStageConfigDialog`
- `GamePage.vue` — watch `currentStage` → play/stop auto

**Migration :** `AddAmbientAudio`, `AddAmbientAudioLoop`

## Playlist

- Entités `Playlist` (campaignId, name) + `PlaylistTrack` (playlistId, order, title, sourceType, mediaFileId?, youtubeUrl?)
- CRUD `GET|POST|PUT|DELETE /api/playlist/campaign/{id}` + `/api/playlist/{id}/tracks` + `POST /tracks/reorder`
- `POST /api/playlist/campaign/{id}/play|stop` — broadcast SignalR `PlaylistPlay/Stop` (commande + URL, pas bytes)
- `usePlaylistAudio.ts` — HTML5 Audio + YouTube IFrame API (instance séparée de `useAmbientAudio`)
- `useLocalAudioMix.ts` — `musicVolume` + `ambientVolume` persistés localStorage
- `stores/playlist.ts` — CRUD + état lecture (`currentTrack`, `isPlaying`, `loopTrack`, `loopPlaylist`)
- `GamePlaylistPanel.vue` — MJ : CRUD + play par piste ; Joueurs : "En lecture" en lecture seule
- `GamePage.vue` — SignalR handlers + auto-advance MJ si loopPlaylist

**Migration :** `AddPlaylist`

- **Musique en cours** : retenue en mémoire du serveur (`IPlaybackStateStore`, singleton, perdue au redémarrage) ; une page ouverte en cours de session reprend via `GET playlist/campaign/{id}/now` (`resumePlaylist` dans `useGameAudio`) ; boucles changées en lecture via `PUT .../loops` → `PlaylistLoopsChanged`.

## Portes et fenêtres

- **Sons porte/fenêtre ✅ (juin 2026)** — `Wall.SoundPreset: string?` (presets : wood, metal, stone, magic, cell). Migration `AddDoorSound`. Son joué côté client via `HTMLAudioElement` (`/public/sounds/door/{preset}-{open|close}.mp3`) ; `magic` est généré dans le navigateur (`audio/doorSynth.ts`). Double-clic sur bouton porte/fenêtre en mode préparation (MJ) → `WallSoundDialog.vue`. Sélecteur aussi dans panneau murs (mode select). Nouvelle porte : `wood` par défaut. Clients distants : son joué via callback `onDoorToggled` dans `useRealtimeWalls`. Fix : `UpdateWall` backend ajoutait `IsDoorLocked` et `SoundPreset` manquants. `useDoorSound.ts` composable.

## Voix : qui parle

- **Voix — qui parle ✅ (refait le 18 déc. 2026, recherches hark / VAD adaptatif / Discord)** — **`composables/audio/useVoiceInput.ts` = seule source** (état de module : une instance par page, partagée par le panneau et la page ; remplace `useMicDetection.ts`). Micro filtré sur la **bande de la voix** (passe-haut 250 Hz + passe-bas 3 500 Hz), niveau **RMS réel en dB** calculé dans un `AudioWorklet` toutes les 1024 trames (~21 ms ; analyseur sur `requestAnimationFrame` seulement en repli). **Sensibilité automatique** (défaut) : seuil = bruit de fond + 14 dB (≥ −62 dB), bruit suivi vite à la baisse, lentement à la hausse, figé pendant la parole, 0,5 s de calibrage ; **manuelle** = curseur (−25 à −70 dB). Démarrage = **~85 ms de voix d'affilée** (un clic, un choc, une toux brève ne comptent pas — vérifié avec un faux micro Chromium et un WAV voix + clic), arrêt après 450 ms sous le seuil − 6 dB. Niveau envoyé 1 doux / 2 normal / 3 fort (anneau qui suit la voix). **Appuyer pour parler** : touche au choix (défaut **T**, `KeyboardEvent.code`, ou boutons latéraux de la souris `Mouse3` / `Mouse4`), écouteurs en capture (la touche n'est pas aussi un raccourci du HUD), relâché 150 ms après, perte du focus = relâché ; marche sans micro (niveau normal). Réglages mémorisés sur l'appareil (`noctaris:voice-*`, micro `noctaris_mic_device_id`) ; voix rallumée à l'ouverture de la partie si elle l'était et que le micro est déjà autorisé (`restore`, Permissions API) ; micro choisi débranché = micro par défaut ; `echoCancellation` / `noiseSuppression` / `autoGainControl` demandés. **UI** : `components/game/hud/GameVoiceControls.vue` = pied du panneau Groupe (bouton vert allumé, vumètre avec repère doré du seuil, ou « Maintenir T ») + volet de réglages (micro en `q-select` avec « Par défaut (nom) », mode en `q-btn-toggle`, sensibilité auto / curseur + grand vumètre, touche à enregistrer, phrase de confidentialité). Touche **U** = allumer / couper la voix ; la touche « parler » est listée dans la fenêtre des raccourcis. **Envoi** (`useSpeakingIndicators`) : ≤ 1 message « parle » / 150 ms + dernier état, renvoyé quand le niveau ou le jeton sélectionné change (l'anneau suit la sélection) ; en changeant de niveau, les « parle » des autres sont effacés (ils appartenaient à l'ancien niveau) et un `PlayerSpeaking` d'un autre niveau est ignoré. **Hub** : `SendSpeaking(stageId, tokenId, level)` (≤ 1 / 100 ms par connexion, niveau borné 1..3) → `PlayerSpeaking(stageId, userId, tokenId, level)` ; le serveur envoie lui-même `PlayerStoppedSpeaking` au `LeaveStage` et à la déconnexion d'une connexion qui parlait (avant : anneau bloqué chez les autres). **Anneau** (`TokenSprite`) : halo doux + trait fin serré autour du jeton (couleur du joueur, `playerColor`), 3 ondes **au temps réel** (`deltaMS`, même rythme à 60 / 144 Hz), plus rapides / larges / vives quand la voix est forte ; animations réduites = un anneau immobile ; **coupé quand le jeton devient caché** (sa couche est à part, il trahissait le jeton). Couche `speakingRingsContainer` au-dessus de `DayNightLayer` (non assombrie la nuit).
