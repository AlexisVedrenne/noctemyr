export const overlay = {
  preparationTitle: 'Campaign in preparation',
  preparationSub: 'The session has not started yet. Please wait.',
  endedTitle: 'Session ended',
  pausedTitle: 'Game paused',
  pausedSub: 'The GM will resume soon. Chat and journal stay open.',
  spawnMarkerTooltip: 'Player spawn point (drag to move)',
};

export const shortcuts = {
  title: 'Keyboard shortcuts',
  quick: "The character's shortcuts",
  hand: 'Hand',
  ruler: 'Ruler',
  draw: 'Drawing',
  chat: 'Chat',
  actors: 'Actors',
  combat: 'Combat',
  journal: 'Journal',
  rules: 'Game system rules',
  maps: 'Maps (GM)',
  encounters: 'Encounters (GM)',
  play: 'Play mode (GM)',
  prep: 'Prepare mode (GM)',
  torch: "Turn the token's light on / off",
  hideUi: 'Hide the interface',
  help: 'This help',
  move: 'Move the selected token',
  deleteKey: 'Del',
  delete: 'Delete the selection',
  escapeKey: 'Esc',
  escape: 'Cancel, leave a tool, close',
  cursors: "Show / hide the others' cursors",
  pingKey: 'Click\u00a0and\u00a0hold',
  ping: 'Ping on the map',
  alertKey: 'Alt + Click\u00a0and\u00a0hold',
  alert: 'Alert ping',
  focusKey: 'Shift + Click\u00a0and\u00a0hold',
  focus: "Look here: centres everyone's map (GM)",
  voice: 'Turn the voice on / off (speaking indicator)',
  ptt: 'Push to talk (hold)',
};

export const sidebar = {
  tabsLabel: 'Game panels',
};

export const companion = {
  loading: 'Loading the game',
  viewMap: 'See the map',
  tabsLabel: 'Companion sections',
  tabs: { sheet: 'Sheet', combat: 'Combat', chat: 'Chat', journal: 'Journal', rules: 'Rules', music: 'Music', party: 'Party', levels: 'Levels' },
  backToParty: 'Back to the party',
  openSheet: "Open {name}'s sheet",
  noParty: 'Nobody on this level',
  noPartySub: "The tokens on the players' level will show here, sorted by type.",
  noType: 'No type',
  elsewhere: 'Not on this level',
  noMaps: 'No maps',
  yourTurn: 'Your turn',
  chooseCharacter: 'Character shown',
  noCharacter: 'No character',
  noCharacterSub: 'The GM has not given you a character in this campaign yet.',
  dice: 'Roll dice',
  diceAs: 'Roll as {name}',
  connection: { idle: 'Connecting', connected: 'Connected', reconnecting: 'Reconnecting…', disconnected: 'Disconnected' },
};

export const toolbar = {
  chat: 'Chat',
  cursorsShown: "Others' cursors: shown",
  cursorsHidden: "Others' cursors: hidden",
  settings: 'Campaign settings',
  fullscreen: 'Full screen',
  exitFullscreen: 'Exit full screen',
  back: 'Back to campaigns',
  status: 'Game status: {status}',
  location: 'Location',
  switchMap: 'Switch map',
  playersShort: 'Players',
  playersHere: 'Players here',
  sendPlayersHere: 'Send the players here',
  nowPlaying: 'Now playing: {title}. Open the music',
  sky: 'Time and weather',
  skyByGm: 'The GM sets the time and the weather.',
  hideUi: 'Hide the interface',
  showUi: 'Show the interface',
  companion: 'Companion view (no map)',
};

export const toolDock = {
  label: 'Tools',
  modeLabel: 'Mode',
  modePlay: 'Play',
  modePlayHint: 'session tools',
  modePrep: 'Prepare',
  modePrepHint: 'walls, lights, portals, pins',
  portalHint: 'Place a portal (click on the map)',
  pinPlace: 'Place a pin',
  lightHint: 'Double-click a light icon to set it.',
  tooltipHand: 'Move · hold the button on the map to point something out',
  tooltipRuler: 'Measure · Shift for a free measure · Escape to leave',
  tooltipDraw: 'Draw (ephemeral) · Escape to leave',
  handName: 'Hand',
  rulerName: 'Ruler',
  drawName: 'Drawing',
  roofName: 'Roofs',
  tooltipRoof: 'Roofs: covered areas, no rain or snow under them',
  roofBanner: 'Roofs: double-click in a closed room to cover it, drag for a rectangle, or click corner by corner (double-click to close). Esc to stop.',
  roofSelectedBanner: 'Roof selected: drag it or drag its corners. Double-click an edge to add a corner, a corner to remove it. Delete: remove the roof.',
  tooltipWalls: 'Walls',
  tooltipLights: 'Lights',
  wallSelect: 'Select',
  wallSolid: 'Solid wall',
  wallInvisible: 'Invisible wall',
  wallDoor: 'Door',
  wallWindow: 'Window',
  wallSnap: 'Snap to grid',
  selectHint: 'Click: select · Drag: move · Delete: remove',
  drawHint: 'Ctrl + click: place each point · Escape: stop · Right-click: pan the map',
  drawBanner: 'Drawing walls: hold Ctrl and click to place each point. Escape to stop.',
  portal: 'Portal',
  portalCancel: 'Cancel portal',
  soundDoor: 'Door sound',
  soundWindow: 'Window sound',
  lightPlace: 'Place a light',
  lightAnimateAll: 'Animate the lights…',
  lightCancel: 'Cancel placement',
  lightShowIcons: 'Show icons',
  sound: {
    none: 'None',
    wood: 'Wood',
    metal: 'Metal',
    stone: 'Stone',
    magic: 'Magic',
    cell: 'Cell',
  },
};

export const rules = {
  kicker: 'Game system rules',
  widen: 'Widen the panel',
  narrow: 'Back to the normal width',
  noSystem: 'This campaign has no known game system.',
};

export const panel = {
  scenes: 'Maps',
  actors: 'Actors',
  pins: 'Pins',
  journal: 'Journal',
  rules: 'Rules',
  combat: 'Combat',
  encounter: 'Encounters',
  playlist: 'Music',
  sound: 'Sound',
};

export const stageLoading = {
  label: 'Loading scene…',
};

export const loadState = {
  errorTitle: 'The game could not be loaded',
  errorText: '{message} Check your connection, then try again.',
  forbiddenTitle: 'You do not have access to this game',
  forbiddenText: 'It no longer exists, or you are not part of this campaign. Ask the GM to invite you.',
  noMapTitleGm: 'No map in this campaign',
  noMapTextGm: 'Create a map in the Maps panel: it will show here, ready for tokens.',
  noMapTitlePlayer: 'No map yet',
  noMapTextPlayer: 'The GM has not prepared a map for this game yet. Chat and journal are already open.',
  retry: 'Try again',
  back: 'Back to campaigns',
  openScenes: 'Open the Maps panel',
};

export const connection = {
  reconnecting: 'Connection lost — reconnecting… Other people\'s actions no longer show.',
  lost: 'Connection lost. Trying again automatically in a few seconds.',
  retry: 'Try now',
  restored: 'Connection back: the game is up to date.',
};

export const status = {
  pausedToast: 'The GM paused the game.',
  resumedToast: 'The game resumes.',
  startedToast: 'The game starts.',
  movedTo: 'The GM takes you to: {name}',
};

export const zoom = {
  in: 'Zoom in',
  out: 'Zoom out',
  label: 'Map view',
  fit: 'Fit to screen',
};
