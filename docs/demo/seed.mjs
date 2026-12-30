// Creates the sample campaign through the API: two maps, their lights, the characters, a combat, some history.
import { readFileSync } from 'node:fs';
import { AT, CELL, CRYPT_WALLS, INN_ROOF, INN_WALLS, MAPS, TOKENS_AT, UPSTAIRS_ROOF, UPSTAIRS_WALLS } from './layout.mjs';
import { TEXTS } from './texts.mjs';

const image = (name) => readFileSync(new URL(`./images/${name}.webp`, import.meta.url));
const at = (cells) => cells * CELL;

export class Client {
  constructor(base, lang, token = null) { Object.assign(this, { base, lang, token }); }
  async call(method, path, body) {
    const form = body instanceof FormData;
    const res = await fetch(this.base + path, {
      method,
      headers: { 'Accept-Language': this.lang, 'X-Client-Id': 'demo', ...(form ? {} : { 'Content-Type': 'application/json' }), ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}) },
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    });
    if (res.status === 429) { await new Promise((r) => setTimeout(r, 10_000)); return this.call(method, path, body); }
    const text = await res.text();
    if (res.status >= 300) throw new Error(`${method} ${path} -> ${res.status} ${text}`);
    return text ? JSON.parse(text) : null;
  }
  get(path) { return this.call('GET', path); }
  post(path, body) { return this.call('POST', path, body); }
  put(path, body) { return this.call('PUT', path, body); }
  async login(pseudo, password) {
    const session = await new Client(this.base, this.lang).post('/auth/login', { pseudo, password });
    const client = new Client(this.base, this.lang, session.token);
    return Object.assign(client, { session, id: session.user.id });
  }
  async folder(entityType, entityId, name) {
    return (await this.post('/media/folder', { entityId, entityType, name, parentId: null })).folder.id;
  }
  async upload(folderId, name, data, type = 'image/webp') {
    const form = new FormData();
    form.append('file', new Blob([data], { type }), name);
    form.append('folderId', folderId);
    return (await this.post('/media/upload', form)).id;
  }
}

/** Accounts: the administrator, a game master and three players. */
export async function accounts(base, lang, password) {
  const guest = new Client(base, lang);
  await guest.post('/auth/bootstrap', { token: 'bootstrap', pseudo: 'admin', password, firstName: 'Ada', lastName: 'Min', email: 'admin@example.org' }).catch(() => {});
  const admin = await guest.login('admin', password);
  const out = { admin };
  for (const [key, pseudo] of [['gm', 'Morgan'], ['theo', 'Theo'], ['nora', 'Nora'], ['sam', 'Sam']]) {
    await admin.post('/auth/register', { pseudo, password, firstName: pseudo, lastName: 'Demo', email: `${pseudo.toLowerCase()}@example.org`, roles: [{ id: '33333333-3333-3333-3333-333333333333', name: 'Player' }] }).catch(() => {});
    out[key] = await guest.login(pseudo, password);
  }
  return out;
}

const HEROES = {
  lyra: { classKey: 'rogue', speciesKey: 'elf', backgroundKey: 'criminal', level: 3, abilities: { str: 10, dex: 17, con: 13, int: 14, wis: 12, cha: 11 }, skills: { stealth: 2, perception: 2, acrobatics: 1, insight: 1 }, armorKey: 'studdedLeather', weapons: [{ id: 'w1', key: 'shortsword', magic: 0, qty: 1 }, { id: 'w2', key: 'shortbow', magic: 0, qty: 1 }], created: true },
  brom: { classKey: 'fighter', speciesKey: 'dwarf', backgroundKey: 'soldier', level: 3, abilities: { str: 17, dex: 12, con: 16, int: 8, wis: 12, cha: 10 }, skills: { athletics: 1, intimidation: 1 }, armorKey: 'chainMail', shield: true, weapons: [{ id: 'w1', key: 'battleaxe', magic: 0, qty: 1 }], created: true },
  sorin: { classKey: 'wizard', speciesKey: 'human', backgroundKey: 'sage', level: 3, abilities: { str: 8, dex: 14, con: 13, int: 17, wis: 12, cha: 10 }, skills: { arcana: 1, history: 1 }, cantrips: ['fireBolt', 'light', 'mageHand'], spellbook: ['magicMissile', 'shield', 'sleep', 'detectMagic', 'mageArmor', 'mistyStep'], prepared: ['magicMissile', 'shield', 'sleep', 'mageArmor', 'mistyStep'], created: true },
};

/** `music: false` leaves out the playlist: its tracks are silent, they only fill the screenshots. */
export async function seed(users, lang, { music = true } = {}) {
  const T = TEXTS[lang];
  const { gm, theo, nora, sam } = users;
  const world = await gm.post('/world', { name: T.world[0], description: T.world[1], owner: { id: gm.id } });
  const newCampaign = async ([name, description], ambiance) => {
    const c = await gm.post('/campaign', { name, description, world: { id: world.id }, worldId: world.id, tags: '', gameSystemKey: 'srd5e' });
    for (const p of [theo, nora, sam]) await gm.post('/campaign/player', { idCampaign: c.id, idPlayer: p.id, role: 'Player' });
    await gm.put(`/campaign/${c.id}/ambiance`, { ambianceKey: ambiance });
    return c.id;
  };
  const other = await newCampaign(T.second, 'marees');
  const campaign = await newCampaign(T.campaign, 'taverne');
  await gm.put(`/campaign/${campaign}/status`, { status: 'Active' });
  await gm.put(`/campaign/${campaign}/settings`, { permissions: { playersCanMoveTokens: true, playersCanRollDice: true, playersCanEditCharacters: true } });
  for (const [p, color] of [[gm, '#FDC800'], [theo, '#4ADE80'], [nora, '#93B8F5'], [sam, '#F472B6']])
    await gm.put('/campaign/player/profile', { idCampaign: campaign, idPlayer: p.id, color });

  // --- Maps ---
  const dressed = async (map, stage, picture) => {
    const folder = (await gm.get(`/media/folder/Map/${map.id}`))[0]?.id ?? await gm.folder('Map', map.id, map.name);
    const mediaFileId = await gm.upload(folder, `${picture}.webp`, image(picture));
    return { ...stage, width: at(MAPS[picture].width), height: at(MAPS[picture].height), mediaFileId };
  };
  const newMap = async (name, picture) => {
    await gm.post('/map', { name, description: '', gridSize: CELL, showGrid: true, campaign: { id: campaign } });
    const map = (await gm.get(`/map/${campaign}/all`)).find((m) => m.name === name);
    return { ...map, stage: await dressed(map, map.stages[0], picture) };
  };
  const inn = await newMap(T.maps.inn, 'inn');
  const crypt = await newMap(T.maps.crypt, 'crypt');
  await gm.post(`/map/stage/${inn.id}`, { name: T.maps.upLevel, level: 1, width: at(MAPS.upstairs.width), height: at(MAPS.upstairs.height) });
  const upstairs = await dressed(inn, (await gm.get(`/map/${campaign}/all`)).find((m) => m.id === inn.id).stages.find((x) => x.level === 1), 'upstairs');
  const saveStage = (stage) => gm.put('/map/stage/save/config', stage);
  const point = (place) => ({ x: at(AT[place][0]), y: at(AT[place][1]) });
  const spawn = (place) => ({ spawnPointX: point(place).x, spawnPointY: point(place).y });
  const fog = { fogEnabled: true, fogExplorationEnabled: true, fogExploredOpacity: 0.5 };
  const evening = { dayNightEnabled: true, timeOfDay: 18.6, weatherType: 'rain_light', weatherIntensity: 0.5, weatherWindAngle: 25, weatherSoundEnabled: false };
  Object.assign(inn.stage, { name: T.maps.innLevel, ...fog, ...evening, ...spawn('frontDoor') });
  Object.assign(upstairs, { name: T.maps.upLevel, ...fog, ...evening, ...spawn('upLanding') });
  Object.assign(crypt.stage, { name: T.maps.cryptLevel, ambientBrightness: 0.4, ambientColor: '#8fa3c8', ...fog, ...spawn('cryptLanding') });
  for (const stage of [inn.stage, upstairs, crypt.stage]) await saveStage(stage);
  const walls = async (stage, list) => {
    for (const w of list) await gm.post(`/map/stage/${stage.id}/walls`, { x1: at(w.x1), y1: at(w.y1), x2: at(w.x2), y2: at(w.y2), type: w.type, soundPreset: w.soundPreset ?? null, isDoorLocked: w.isDoorLocked ?? false, isDoorOpen: false });
  };
  await walls(inn.stage, INN_WALLS);
  await walls(upstairs, UPSTAIRS_WALLS);
  await walls(crypt.stage, CRYPT_WALLS);
  for (const [stage, roof] of [[inn.stage, INN_ROOF], [upstairs, UPSTAIRS_ROOF]]) await gm.post(`/map/stage/${stage.id}/roofs`, { points: roof.map(([x, y]) => ({ x: at(x), y: at(y) })) });
  const light = (stage, [x, y], label, colorHex, rangeMeters, animation, intensity = 1) =>
    gm.post(`/map/stage/${stage.id}/lights`, { positionX: at(x), positionY: at(y), label: T.lights[label], colorHex, rangeMeters, attenuationMeters: rangeMeters * 0.6, intensity, animation, animationSpeed: 0.5, animationIntensity: 0.5, isActive: true });
  await light(inn.stage, AT.hearth, 'hearth', '#ff8a2b', 9, 'fire', 0.6);
  await light(inn.stage, AT.oven, 'kitchen', '#ff9d45', 5, 'fire', 0.45);
  for (const table of AT.tables) await light(inn.stage, table, 'candle', '#ffb45c', 3, 'flicker', 0.35);
  await light(inn.stage, AT.porch, 'lantern', '#ffa64a', 6, 'torch', 0.5);
  await light(inn.stage, AT.backDoor, 'lantern', '#ffa64a', 5, 'torch', 0.45);
  await light(upstairs, AT.upHearth, 'hearth', '#ff8a2b', 9, 'fire', 0.6);
  await light(upstairs, AT.upLamp, 'lantern', '#ffb45c', 5, 'flicker', 0.4);
  await light(upstairs, AT.upRoom, 'candle', '#ffb45c', 4, 'flicker', 0.4);
  await light(crypt.stage, AT.circle, 'ritual', '#3fe0c0', 9, 'magic', 0.6);
  await light(crypt.stage, AT.pool, 'altar', '#7fa8ff', 6, 'ghost', 0.5);
  await light(crypt.stage, AT.sconce, 'altar', '#ff9d45', 6, 'torch', 0.45);
  await light(crypt.stage, AT.farSconce, 'altar', '#ff9d45', 4, 'flicker', 0.3);
  const portal = (from, to, place, target, label, icon) => gm.post(`/map/stage/${from.id}/portals`, { sourceStageId: from.id, targetStageId: to.id, posX: point(place).x, posY: point(place).y, targetX: point(target).x, targetY: point(target).y, label, icon });
  await portal(inn.stage, upstairs, 'innStairs', 'upLanding', T.portals[0], 'mdi-stairs-up');
  await portal(upstairs, inn.stage, 'upStairs', 'innLanding', T.portals[1], 'mdi-stairs-down');
  await portal(inn.stage, crypt.stage, 'trapdoor', 'cryptLanding', T.portals[2], 'mdi-stairs-down');
  await portal(crypt.stage, inn.stage, 'cryptStairs', 'trapdoor', T.portals[1], 'mdi-stairs-up');

  // --- Characters ---
  const types = await gm.get(`/characterType/campaign/${campaign}`);
  // The default types are named in the language of whoever created the account, maybe not the table's.
  const typeNames = [['Personnage joueur', 'Player character'], ['PNJ', 'NPC'], ['Créature', 'Creature']];
  const typeIds = [];
  for (const names of typeNames) {
    const type = types.find((t) => names.includes(t.name));
    const name = names[lang === 'en' ? 1 : 0];
    if (type.name !== name) await gm.put('/characterType', { id: type.id, name });
    typeIds.push(type.id);
  }
  const [pcType, npcType, foeType] = typeIds;
  const folderOf = {};
  for (const key of ['town', 'foes']) {
    await gm.post('/character/folders', { name: T.folders[key], campaignId: campaign }).then((r) => { folderOf[key] = r.dto.id; });
  }
  const characters = {};
  const newCharacter = async (key, typeId, extra = {}, owner = null, folder = null) => {
    const dto = (await gm.post('/character', { name: T.names[key], type: { id: typeId }, campaign: { id: campaign }, ...(owner ? { owner: { id: owner.id } } : {}), ...(folder ? { folderId: folder } : {}) })).dto;
    const pictures = await gm.folder('Character', dto.id, T.names[key]);
    const file = await gm.upload(pictures, `${key}.webp`, image(key));
    const full = await gm.get(`/character/${dto.id}`);
    await gm.put('/character', { ...full, type: { id: typeId }, mediaFileId: file, tokenMediaFileId: file, ...extra });
    characters[key] = dto.id;
  };
  const eyes = { visionEnabled: true, visionRangeMeters: 9, visionAngleDeg: 360 };
  await newCharacter('lyra', pcType, { ...eyes, visionMode: 'darkvision' }, theo);
  await newCharacter('brom', pcType, { ...eyes, lightEnabled: true, lightRangeMeters: 4, lightAttenuationMeters: 2.5, lightIntensity: 0.4, lightColorHex: '#ff9329', lightAnimation: 'torch' }, nora);
  await newCharacter('sorin', pcType, eyes, sam);
  await newCharacter('innkeeper', npcType, {}, null, folderOf.town);
  await newCharacter('stranger', npcType, { hideNameForPlayers: true }, null, folderOf.town);
  await newCharacter('goblin', foeType, { tokensShareSheet: false }, null, folderOf.foes);
  await newCharacter('skeleton', foeType, { tokensShareSheet: false }, null, folderOf.foes);
  await newCharacter('king', foeType, { isBoss: true, tokenWidthCells: 2, tokenHeightCells: 2 }, null, folderOf.foes);
  for (const [key, sheet] of Object.entries(HEROES)) {
    await gm.put(`/character/${characters[key]}/sheet`, sheet);
    const saved = JSON.parse((await gm.get(`/character/${characters[key]}`)).sheetData);
    await gm.put(`/character/${characters[key]}/sheet`, { pvCurrent: Math.max(1, saved.pvMax - (key === 'brom' ? 9 : 0)) });
  }
  for (const [key, monster, abilities] of [['goblin', 'goblinWarrior', { dex: 15 }], ['skeleton', 'skeleton', { dex: 14 }]]) await gm.put(`/character/${characters[key]}/sheet`, { monster, abilities, created: true }).catch(() => {});
  await gm.put(`/character/${characters.king}/sheet`, { classKey: 'fighter', level: 8, abilities: { str: 18, con: 18, dex: 12 }, created: true });
  const token = (key, stage, x, y) => gm.post(`/token/${characters[key]}/${stage.id}`, { positionX: at(x), positionY: at(y), rotation: 0 });
  for (const [stage, places] of [[inn.stage, TOKENS_AT.inn], [crypt.stage, { king: TOKENS_AT.crypt.king, skeleton: TOKENS_AT.crypt.skeleton }]])
    for (const [key, cells] of Object.entries(places)) for (const [x, y] of Array.isArray(cells[0]) ? cells : [cells]) await token(key, stage, x, y);

  // --- What the table left behind ---
  for (const [name, description, quantity] of T.items) await gm.post(`/character/${characters.lyra}/inventory`, { name, description, quantity });
  for (const [title, content, isShared] of T.notes) await theo.post(`/character/${characters.lyra}/notes?campaignId=${campaign}`, { title, content, isShared, isPinned: isShared });
  // Shortcut bars ready to use: the player's for Lyra, the GM's for the goblins and the skeletons. The app names them.
  const bar = (user, key, keys) => user.put(`/character/${characters[key]}/quick-actions?campaignId=${campaign}`, keys.map((actionKey) => ({ actionKey, label: '…' })));
  await bar(theo, 'lyra', ['weapon.w1.hit', 'weapon.w1.one', 'weapon.w1.sneak', 'weapon.w2.hit', 'skill.stealth']);
  await bar(gm, 'goblin', ['creature.goblinWarrior.0.0.hit', 'creature.goblinWarrior.0.0.damage0', 'skill.stealth']);
  await bar(gm, 'skeleton', ['creature.skeleton.0.0.hit', 'creature.skeleton.0.0.damage0']);
  for (const [i, [title, content, folder]] of T.pins.entries())
    await gm.post('/mappin', { mapStageId: inn.stage.id, posX: at([2.9, 12.6, 1.5][i]), posY: at([8.4, 4.6, 9.4][i]), type: 'Text', title, content, folder, isVisibleToPlayers: i === 0, isClickable: true, isPickupable: i === 1, triggerRadius: 0.5 });
  for (const [i, [title, content, isPublic]] of T.journal.entries()) await gm.post('/journal', { title, content, isPublic, campaignId: campaign, sessionDate: `2026-11-${10 + i * 7}T19:00:00Z` });
  for (const [i, [title, content, isPublic, tags]] of T.lore.entries()) await gm.post(`/world/${world.id}/lore`, { worldId: world.id, title, content, isPublic, tags, order: i });
  for (const [i, [fictiveDate, title, description]] of T.timeline.entries()) await gm.post(`/world/${world.id}/timeline`, { worldId: world.id, fictiveDate, title, description, sortOrder: i, isPublic: true });
  await gm.post(`/campaign/${campaign}/encounter-templates`, { name: T.encounters[0], entries: [{ characterId: characters.goblin, count: 4 }] });
  await gm.post(`/campaign/${campaign}/encounter-templates`, { name: T.encounters[1], entries: [{ characterId: characters.skeleton, count: 3 }, { characterId: characters.king, count: 1 }] }).catch(() => {});
  const playlist = music && await gm.post(`/playlist/campaign/${campaign}`, { name: T.playlist[0] });
  const musicFolder = music && await gm.folder('Campaign', campaign, T.playlist[0]);
  if (music) for (const [i, title] of T.playlist[1].entries()) {
    const mediaFileId = await gm.upload(musicFolder, `${title}.wav`, silence(90 + i * 40), 'audio/wav');
    await gm.post(`/playlist/${playlist.id ?? playlist.dto?.id}/tracks`, { title, sourceType: 'file', mediaFileId, order: i });
  }
  await gm.post(`/map/stage/${inn.stage.id}/activate`);
  const say = (user, content, extra = {}) => user.post('/chat', { content, campaignId: campaign, ...extra });
  await say(gm, T.chat.gm);
  await say(theo, T.chat.lyra, { authorId: characters.lyra });
  await say(theo, '/r 1d20+7', { authorId: characters.lyra });
  await say(nora, T.chat.brom, { authorId: characters.brom });
  await say(gm, T.chat.whisper, { targetUserId: theo.id });
  await say(gm, '/sr 1d20+4');
  return { world: world.id, campaign, other, inn, crypt, characters };
}

/** A silent sound of the given length (8 kHz mono): the tracks only have to exist. */
function silence(seconds) {
  const n = seconds * 8000, b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  return b;
}
