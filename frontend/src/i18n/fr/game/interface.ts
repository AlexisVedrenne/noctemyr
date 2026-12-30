export const overlay = {
  preparationTitle: 'Campagne en préparation',
  preparationSub: 'La partie n\'a pas encore commencé. Merci de patienter.',
  endedTitle: 'La session est terminée',
  pausedTitle: 'Partie en pause',
  pausedSub: 'Le MJ reprendra bientôt. Le chat et le journal restent ouverts.',
  spawnMarkerTooltip: 'Point d\'apparition joueurs (glisser pour déplacer)',
};

export const shortcuts = {
  title: 'Raccourcis clavier',
  quick: 'Raccourcis du personnage',
  hand: 'Main',
  ruler: 'Règle',
  draw: 'Dessin',
  chat: 'Chat',
  actors: 'Acteurs',
  combat: 'Combat',
  journal: 'Journal',
  rules: 'Règles du système de jeu',
  maps: 'Cartes (MJ)',
  encounters: 'Rencontres (MJ)',
  play: 'Mode Jouer (MJ)',
  prep: 'Mode Préparer (MJ)',
  torch: 'Allumer / éteindre la lumière du jeton',
  hideUi: "Masquer l'interface",
  help: 'Cette aide',
  move: 'Déplacer le jeton sélectionné',
  deleteKey: 'Suppr',
  delete: 'Supprimer la sélection',
  escapeKey: 'Échap',
  escape: 'Annuler, quitter un outil, fermer',
  cursors: 'Montrer / masquer les curseurs des autres',
  pingKey: 'Clic\u00a0maintenu',
  ping: 'Ping sur la carte',
  alertKey: 'Alt + Clic\u00a0maintenu',
  alert: "Ping d'alerte",
  focusKey: 'Maj + Clic\u00a0maintenu',
  focus: 'Regardez ici : centre la carte de tous (MJ)',
  voice: 'Allumer / couper la voix (indicateur de parole)',
  ptt: 'Appuyer pour parler (maintenir)',
};

export const sidebar = {
  tabsLabel: 'Panneaux de la partie',
};

export const companion = {
  loading: 'Chargement de la partie',
  viewMap: 'Voir la carte',
  tabsLabel: 'Sections du compagnon',
  tabs: { sheet: 'Fiche', combat: 'Combat', chat: 'Chat', journal: 'Journal', rules: 'Règles', music: 'Musique', party: 'Groupe', levels: 'Niveaux' },
  backToParty: 'Retour au groupe',
  openSheet: 'Ouvrir la fiche de {name}',
  noParty: 'Personne sur ce niveau',
  noPartySub: 'Les jetons du niveau des joueurs apparaîtront ici, classés par type.',
  noType: 'Sans type',
  elsewhere: 'Pas sur ce niveau',
  noMaps: 'Aucune carte',
  yourTurn: "C'est votre tour",
  chooseCharacter: 'Personnage affiché',
  noCharacter: 'Aucun personnage',
  noCharacterSub: "Le MJ ne vous a pas encore confié de personnage dans cette campagne.",
  dice: 'Lancer les dés',
  diceAs: 'Lancer en tant que {name}',
  connection: { idle: 'Connexion en cours', connected: 'Connecté', reconnecting: 'Reconnexion…', disconnected: 'Déconnecté' },
};

export const toolbar = {
  chat: 'Chat',
  cursorsShown: 'Curseurs des autres : affichés',
  cursorsHidden: 'Curseurs des autres : masqués',
  settings: 'Paramètres de la campagne',
  fullscreen: 'Plein écran',
  exitFullscreen: 'Quitter le plein écran',
  back: 'Retour aux campagnes',
  status: 'Statut de la partie : {status}',
  location: 'Lieu',
  switchMap: 'Changer de carte',
  playersShort: 'Joueurs',
  playersHere: 'Joueurs ici',
  sendPlayersHere: 'Y envoyer les joueurs',
  nowPlaying: 'Musique en cours : {title}. Ouvrir la musique',
  sky: 'Heure et météo',
  skyByGm: "Le MJ règle l'heure et la météo.",
  hideUi: "Masquer l'interface",
  showUi: "Afficher l'interface",
  companion: 'Vue compagnon (sans carte)',
};

export const toolDock = {
  label: 'Outils',
  modeLabel: 'Mode',
  modePlay: 'Jouer',
  modePlayHint: 'outils de séance',
  modePrep: 'Préparer',
  modePrepHint: 'murs, lumières, portails, épingles',
  portalHint: "Poser un portail (cliquez sur la carte)",
  pinPlace: 'Poser une épingle',
  lightHint: 'Double-clic sur une icône de lumière pour la régler.',
  tooltipHand: 'Déplacer · maintenir le clic sur la carte pour signaler un point',
  tooltipRuler: 'Mesurer · Maj pour une mesure libre · Échap pour quitter',
  tooltipDraw: 'Dessiner (éphémère) · Échap pour quitter',
  handName: 'Main',
  rulerName: 'Règle',
  drawName: 'Dessin',
  roofName: 'Toits',
  tooltipRoof: 'Toits : zones couvertes, la pluie et la neige n’y tombent pas',
  roofBanner: 'Toits : double-clic dans une pièce fermée pour la couvrir, glisser pour un rectangle, ou cliquer coin par coin (double-clic pour fermer). Échap pour arrêter.',
  roofSelectedBanner: 'Toit choisi : glissez-le ou glissez ses coins. Double-clic sur un bord : ajouter un coin ; sur un coin : le retirer. Suppr : l’effacer.',
  tooltipWalls: 'Murs',
  tooltipLights: 'Lumières',
  wallSelect: 'Sélectionner',
  wallSolid: 'Mur plein',
  wallInvisible: 'Mur invisible',
  wallDoor: 'Porte',
  wallWindow: 'Fenêtre',
  wallSnap: 'Aimanter à la grille',
  selectHint: 'Clic : sélectionner · Glisser : déplacer · Suppr : supprimer',
  drawHint: 'Ctrl + clic : poser chaque point · Échap : arrêter · Clic droit : déplacer la carte',
  drawBanner: 'Tracé de murs : maintenez Ctrl et cliquez pour poser chaque point. Échap pour arrêter.',
  portal: 'Portail',
  portalCancel: 'Annuler portail',
  soundDoor: 'Son porte',
  soundWindow: 'Son fenêtre',
  lightPlace: 'Placer une lumière',
  lightAnimateAll: 'Animer les lumières…',
  lightCancel: 'Annuler placement',
  lightShowIcons: 'Afficher les icônes',
  sound: {
    none: 'Aucun',
    wood: 'Bois',
    metal: 'Métal',
    stone: 'Pierre',
    magic: 'Magique',
    cell: 'Cellule',
  },
};

export const rules = {
  kicker: 'Règles du système de jeu',
  widen: 'Élargir le panneau',
  narrow: 'Remettre le panneau à sa largeur',
  noSystem: "Cette campagne n'a pas de système de jeu connu.",
};

export const panel = {
  scenes: 'Cartes',
  actors: 'Acteurs',
  pins: 'Épingles',
  journal: 'Journal',
  rules: 'Règles',
  combat: 'Combat',
  encounter: 'Rencontres',
  playlist: 'Musique',
  sound: 'Son',
};

export const stageLoading = {
  label: 'Chargement de la scène…',
};

export const loadState = {
  errorTitle: 'Impossible de charger la partie',
  errorText: '{message} Vérifiez votre connexion, puis réessayez.',
  forbiddenTitle: 'Vous n\'avez pas accès à cette partie',
  forbiddenText: 'Elle n\'existe plus, ou vous ne faites pas partie de cette campagne. Demandez au MJ de vous inviter.',
  noMapTitleGm: 'Aucune carte dans cette campagne',
  noMapTextGm: 'Créez une carte dans le panneau Cartes : elle s\'affichera ici, prête à recevoir les jetons.',
  noMapTitlePlayer: 'Pas encore de carte',
  noMapTextPlayer: 'Le MJ n\'a pas encore préparé de carte pour cette partie. Le chat et le journal sont déjà ouverts.',
  retry: 'Réessayer',
  back: 'Retour aux campagnes',
  openScenes: 'Ouvrir le panneau Cartes',
};

export const connection = {
  reconnecting: 'Connexion perdue — reconnexion… Les actions des autres ne s\'affichent plus.',
  lost: 'Connexion perdue. Nouvel essai automatique dans quelques secondes.',
  retry: 'Réessayer maintenant',
  restored: 'Connexion rétablie : la partie est à jour.',
};

export const status = {
  pausedToast: 'Le MJ a mis la partie en pause.',
  resumedToast: 'La partie reprend.',
  startedToast: 'La partie commence.',
  movedTo: 'Le MJ vous emmène sur : {name}',
};

export const zoom = {
  in: 'Zoom avant',
  out: 'Zoom arrière',
  label: 'Vue de la carte',
  fit: 'Tout voir',
};
