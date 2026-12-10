// Test data built through the API. Each spec makes its own world and campaign
// (unique names), so specs do not depend on each other or on the run order.
import { Api } from './api';

export interface Account {
  id: string;
  pseudo: string;
  token: string;
}

export interface Campaign {
  id: string;
  worldId: string;
  mapId: string;
  stageId: string;
  name: string;
  /** Character types of the campaign (the world owner's), by name. */
  types: Record<string, string>;
}

export interface Character {
  id: string;
  name: string;
}

/** The usual cast: Aria (the player's, shared sheet) and a goblin with one sheet per token. */
export interface Cast {
  aria: Character;
  goblin: Character;
  /** Tokens: Aria at (100, 100), goblin 1 at (300, 100), goblin 2 at (400, 100), grid 50. */
  ariaToken: string;
  goblin1: string;
  goblin2: string;
}

export interface CampaignOptions {
  name?: string;
  /** Existing world of the GM (default: a new one). */
  worldId?: string;
  gameSystemKey?: string;
  /** Adds the player account as a member (default true). */
  withPlayer?: boolean;
  /** Also adds this account as a GameMaster (an invited GM). */
  invitedGmId?: string;
  gridSize?: number;
}

let counter = 0;
/** Short suffix unique to this run, so names never collide on a reused database. */
export const unique = (label: string) => `${label} ${Date.now().toString(36)}${(counter++).toString(36)}`;

type CharacterDto = { id: string; name: string; type?: { id: string } | null } & Record<string, unknown>;

export class Data {
  readonly gmApi: Api;

  constructor(readonly gm: Account, readonly player: Account) {
    this.gmApi = new Api(gm.token);
  }

  /** Active campaign of the GM, one map with one level, player as member. */
  async campaign(opts: CampaignOptions = {}): Promise<Campaign> {
    const api = this.gmApi;
    const name = opts.name ?? unique('Campagne');
    const worldId = opts.worldId
      ?? (await api.must<{ id: string }>('POST', '/world', { name: unique('Monde'), description: 'e2e', owner: { id: this.gm.id } })).id;
    const camp = await api.must<{ id: string }>('POST', '/campaign', {
      name, description: 'e2e', world: { id: worldId }, worldId, tags: '', gameSystemKey: opts.gameSystemKey ?? 'simple-jdr',
    });
    if (opts.withPlayer ?? true) {
      await api.must('POST', '/campaign/player', { idCampaign: camp.id, idPlayer: this.player.id, role: 'Player' });
    }
    if (opts.invitedGmId) {
      await api.must('POST', '/campaign/player', { idCampaign: camp.id, idPlayer: opts.invitedGmId, role: 'GameMaster' });
    }
    await api.must('PUT', `/campaign/${camp.id}/status`, { status: 'Active' });
    await this.permissions(camp.id, true);
    await api.must('POST', '/map', { name: unique('Carte'), description: 'e2e', gridSize: opts.gridSize ?? 50, showGrid: true, campaign: { id: camp.id } });
    const map = (await api.must<{ id: string; stages: { id: string }[] }[]>('GET', `/map/${camp.id}/all`))[0]!;
    const stageId = map.stages[0]!.id;
    await api.call('POST', `/map/stage/${stageId}/activate`);
    const typeList = await api.must<{ id: string; name: string }[]>('GET', `/characterType/campaign/${camp.id}`);
    const types = Object.fromEntries(typeList.map((t) => [t.name, t.id]));
    return { id: camp.id, worldId, mapId: map.id, stageId, name, types };
  }

  /** Players' permissions; `canEditSheets` = "players can edit their characters". */
  async permissions(campaignId: string, canEditSheets: boolean): Promise<void> {
    await this.gmApi.must('PUT', `/campaign/${campaignId}/settings`, {
      permissions: { playersCanMoveTokens: true, playersCanRollDice: true, playersCanEditCharacters: canEditSheets },
    });
  }

  /** Character of the campaign; `owner` = 'player' gives it to the player account. */
  async character(c: Campaign, name: string, opts: { owner?: 'player'; typeId?: string } = {}): Promise<Character> {
    const typeId = opts.typeId ?? c.types[opts.owner ? 'Personnage joueur' : 'Créature'] ?? Object.values(c.types)[0];
    const res = await this.gmApi.must<{ dto: { id: string } }>('POST', '/character', {
      name, type: { id: typeId }, campaign: { id: c.id }, ...(opts.owner ? { owner: { id: this.player.id } } : {}),
    });
    return { id: res.dto.id, name };
  }

  async getCharacter(id: string): Promise<CharacterDto> {
    return this.gmApi.must<CharacterDto>('GET', `/character/${id}`);
  }

  /** Reads the character, applies the patch, saves it (PUT /character). */
  async updateCharacter(id: string, patch: Record<string, unknown>): Promise<void> {
    const dto = await this.getCharacter(id);
    await this.gmApi.must('PUT', '/character', { ...dto, type: { id: dto.type?.id }, ...patch });
  }

  /** New character type of the GM's account (types belong to an account). */
  async characterType(name: string): Promise<string> {
    return (await this.gmApi.must<{ id: string }>('POST', '/characterType', { name })).id;
  }

  /** Puts a token of the character on the level, top-left corner at (x, y) in map pixels. */
  async token(characterId: string, stageId: string, x: number, y: number): Promise<string> {
    await this.gmApi.must('POST', `/token/${characterId}/${stageId}`, { positionX: x, positionY: y, rotation: 0 });
    // The creation answers a message only: find the new token on the level.
    type T = { id: string; positionX: number; positionY: number; character?: { id: string } };
    const tokens = await this.gmApi.must<T[]>('GET', `/token/all/stage/${stageId}`);
    const t = tokens.find((k) => k.character?.id === characterId && k.positionX === x && k.positionY === y);
    if (!t) throw new Error(`token of ${characterId} at (${x}, ${y}) not found`);
    return t.id;
  }

  /** Aria (player's, sheet shared by its tokens) and Gobelin (one sheet per token), with their tokens. */
  async cast(c: Campaign, opts: { typeId?: string } = {}): Promise<Cast> {
    const aria = await this.character(c, 'Aria', { owner: 'player', ...(opts.typeId ? { typeId: opts.typeId } : {}) });
    const goblin = await this.character(c, 'Gobelin', opts.typeId ? { typeId: opts.typeId } : {});
    await this.updateCharacter(goblin.id, { tokensShareSheet: false });
    const ariaToken = await this.token(aria.id, c.stageId, 100, 100);
    const goblin1 = await this.token(goblin.id, c.stageId, 300, 100);
    const goblin2 = await this.token(goblin.id, c.stageId, 400, 100);
    return { aria, goblin, ariaToken, goblin1, goblin2 };
  }

  /** Media folder attached to a character (wardrobe, stamps...). */
  async characterFolder(characterId: string, name: string): Promise<string> {
    const res = await this.gmApi.must<{ folder: { id: string } }>('POST', '/media/folder', { entityId: characterId, entityType: 'Character', name, parentId: null });
    return res.folder.id;
  }
}
