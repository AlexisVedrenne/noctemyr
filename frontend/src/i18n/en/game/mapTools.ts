export const door = {
  tooltipPrep: 'Double-click to configure sound',
  tooltipLocked: 'Door locked',
  tooltipPrepGm: 'Double-click: sound · Right-click: lock / unlock',
  tooltipWindowLocked: 'Window locked',
  rightClickLock: 'right-click to lock',
  rightClickUnlock: 'right-click to unlock',
  lockedNotice: 'This door is locked.',
  windowLockedNotice: 'This window is locked.',
  stateOpen: 'open',
  stateClosed: 'closed',
  stateLocked: ', locked',
  ariaDoor: 'Door {state}{lock}',
  ariaWindow: 'Window {state}{lock}',
  tooltipClose: 'Close door',
  tooltipOpen: 'Open door',
  tooltipWindowClose: 'Close window',
  tooltipWindowOpen: 'Open window',
  sound: {
    titleDoor: 'Door sound',
    titleWindow: 'Window sound',
    subtitle: 'Played when it opens and closes',
    choose: 'Choose the sound',
    listen: 'Listen to “{name}”',
    listenShort: 'Listen',
  },
};

export const ping = {
  goTo: "Go to {name}'s ping",
};

export const roof = {
  deleted: 'Roof deleted.',
  notClosed: 'No closed room here: the walls must go all the way around.',
};

export const wall = {
  deleted: 'Wall deleted.',
  undo: 'Undo',
};

export const ruler = {
  cellsOne: '{n} cell',
  cellsMany: '{n} cells',
};

export const portal = {
  tooltipUse: 'Click to take your token there',
  gmHint: 'Drag: move · Right-click: edit',
  named: 'Portal “{name}” to {target}',
  unnamed: 'unnamed',
  deleteTitle: 'Delete the portal',
  deleteMsg: 'Delete the portal “{name}”?',
  deleteBtn: 'Delete the portal',
  titleCreate: 'New portal',
  titleEdit: 'Edit portal',
  labelInput: 'Label *',
  targetStageLabel: 'Target level *',
  returnPortalLabel: 'Return portal (optional)',
  returnPortalHint: 'If set, arrives at this portal. Otherwise, at the level spawn point.',
  iconLabel: 'Icon',
  createBtn: 'Create',
  editBtn: 'Edit',
  noTarget: 'No other level: create one in the Maps panel.',
  placingBanner: 'Click on the map to place the portal. Escape to cancel.',
  subtitle: 'A passage to another level',
  icons: {
    elevator: 'Lift',
    'stairs-up': 'Stairs up',
    'stairs-down': 'Stairs down',
    gate: 'Gate',
    'arrow-right-circle': 'Passage',
  },
};
