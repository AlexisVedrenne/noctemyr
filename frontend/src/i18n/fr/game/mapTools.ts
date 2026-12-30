export const door = {
  tooltipPrep: 'Double-clic pour configurer le son',
  tooltipPrepGm: 'Double-clic : son · Clic droit : verrouiller / déverrouiller',
  tooltipLocked: 'Porte verrouillée',
  tooltipWindowLocked: 'Fenêtre verrouillée',
  rightClickLock: 'clic droit pour verrouiller',
  rightClickUnlock: 'clic droit pour déverrouiller',
  lockedNotice: 'Cette porte est verrouillée.',
  windowLockedNotice: 'Cette fenêtre est verrouillée.',
  stateOpen: 'ouverte',
  stateClosed: 'fermée',
  stateLocked: ', verrouillée',
  ariaDoor: 'Porte {state}{lock}',
  ariaWindow: 'Fenêtre {state}{lock}',
  tooltipClose: 'Fermer la porte',
  tooltipOpen: 'Ouvrir la porte',
  tooltipWindowClose: 'Fermer la fenêtre',
  tooltipWindowOpen: 'Ouvrir la fenêtre',
  sound: {
    titleDoor: 'Son de la porte',
    titleWindow: 'Son de la fenêtre',
    subtitle: "Joué à l'ouverture et à la fermeture",
    choose: 'Choisir le son',
    listen: 'Écouter « {name} »',
    listenShort: 'Écouter',
  },
};

export const ping = {
  goTo: 'Aller au ping de {name}',
};

export const roof = {
  deleted: 'Toit supprimé.',
  notClosed: 'Pas de pièce fermée ici : les murs doivent en faire le tour.',
};

export const wall = {
  deleted: 'Mur supprimé.',
  undo: 'Annuler',
};

export const ruler = {
  cellsOne: '{n} case',
  cellsMany: '{n} cases',
};

export const portal = {
  tooltipUse: 'Cliquer pour y emmener votre jeton',
  gmHint: 'Glisser : déplacer · Clic droit : modifier',
  named: 'Portail « {name} » vers {target}',
  unnamed: 'sans nom',
  deleteTitle: 'Supprimer le portail',
  deleteMsg: 'Supprimer le portail « {name} » ?',
  deleteBtn: 'Supprimer le portail',
  titleCreate: 'Nouveau portail',
  titleEdit: 'Modifier le portail',
  labelInput: 'Label *',
  targetStageLabel: 'Niveau cible *',
  returnPortalLabel: 'Portail retour (optionnel)',
  returnPortalHint: 'Si défini, arrive à ce portail. Sinon, au point d\'apparition du niveau.',
  iconLabel: 'Icône',
  createBtn: 'Créer',
  editBtn: 'Modifier',
  noTarget: 'Aucun autre niveau : créez-en un dans le panneau Cartes.',
  placingBanner: 'Cliquez sur la carte pour poser le portail. Échap pour annuler.',
  subtitle: 'Un passage vers un autre niveau',
  icons: {
    elevator: 'Ascenseur',
    'stairs-up': 'Escalier montant',
    'stairs-down': 'Escalier descendant',
    gate: 'Portail',
    'arrow-right-circle': 'Passage',
  },
};
