// Texts of the game page (game.*), one file per part of the screen.
import {
  overlay,
  shortcuts,
  sidebar,
  companion,
  toolbar,
  toolDock,
  rules,
  panel,
  stageLoading,
  loadState,
  connection,
  status,
  zoom,
} from './interface';
import { chatPanel, chat, voice, connectedPlayers } from './chat';
import { encounterPanel, combatPanel, initiative, boss } from './combat';
import { actorRow, actorFolderTree, addWorldCharacter, actorsPanel } from './actors';
import { genericSheet, characterSheet } from './sheets';
import { spawn, giveMode, tokenBar, wardrobe, radial, token } from './tokens';
import { notes, journalPanel } from './notes';
import { scenesPanel, scene } from './scenes';
import { mapPinViewer, mapPinEditor, pinsPanel } from './pins';
import { door, ping, roof, wall, ruler, portal } from './mapTools';
import { dayNight, lightMarker, lightDialog, lightBatch, weather } from './ambience';
import { playlistPanel } from './music';
import { quick } from './quickActions';

export default {
  spawn,
  giveMode,
  overlay,
  door,
  chatPanel,
  chat,
  actorRow,
  actorFolderTree,
  connectedPlayers,
  addWorldCharacter,
  actorsPanel,
  encounterPanel,
  combatPanel,
  tokenBar,
  initiative,
  shortcuts,
  voice,
  ping,
  sidebar,
  companion,
  boss,
  toolbar,
  mapPinViewer,
  mapPinEditor,
  dayNight,
  roof,
  wall,
  lightMarker,
  lightDialog,
  lightBatch,
  weather,
  ruler,
  toolDock,
  rules,
  panel,
  genericSheet,
  characterSheet,
  notes,
  journalPanel,
  pinsPanel,
  scenesPanel,
  playlistPanel,
  wardrobe,
  radial,
  token,
  stageLoading,
  loadState,
  connection,
  status,
  scene,
  zoom,
  portal,
  quick,
};
