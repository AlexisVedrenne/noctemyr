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

export interface CampaignOptions {
  name?: string;
  gameSystemKey?: string;
  /** Adds the player account as a member (default true). */
  withPlayer?: boolean;
  gridSize?: number;
}

let counter = 0;
/** Short suffix unique to this run, so names never collide on a reused database. */
export const unique = (label: string) => `${label} ${Date.now().toString(36)}${(counter++).toString(36)}`;

export class Data {
  readonly gmApi: Api;

  constructor(readonly gm: Account, readonly player: Account) {
    this.gmApi = new Api(gm.token);
  }

  /** World owned by the GM, active campaign, one map with one level, player as member. */
  async campaign(opts: CampaignOptions = {}): Promise<Campaign> {
    const api = this.gmApi;
    const name = opts.name ?? unique('Campagne');
    const world = await api.must<{ id: string }>('POST', '/world', { name: unique('Monde'), description: 'e2e', owner: { id: this.gm.id } });
    const camp = await api.must<{ id: string }>('POST', '/campaign', {
      name, description: 'e2e', world: { id: world.id }, worldId: world.id, tags: '', gameSystemKey: opts.gameSystemKey ?? 'simple-jdr',
    });
    if (opts.withPlayer ?? true) {
      await api.must('POST', '/campaign/player', { idCampaign: camp.id, idPlayer: this.player.id, role: 'Player' });
    }
    await api.must('PUT', `/campaign/${camp.id}/status`, { status: 'Active' });
    await api.must('PUT', `/campaign/${camp.id}/settings`, {
      permissions: { playersCanMoveTokens: true, playersCanRollDice: true, playersCanEditCharacters: true },
    });
    await api.must('POST', '/map', { name: unique('Carte'), description: 'e2e', gridSize: opts.gridSize ?? 50, showGrid: true, campaign: { id: camp.id } });
    const map = (await api.must<{ id: string; stages: { id: string }[] }[]>('GET', `/map/${camp.id}/all`))[0]!;
    const stageId = map.stages[0]!.id;
    await api.call('POST', `/map/stage/${stageId}/activate`);
    const typeList = await api.must<{ id: string; name: string }[]>('GET', `/characterType/campaign/${camp.id}`);
    const types = Object.fromEntries(typeList.map((t) => [t.name, t.id]));
    return { id: camp.id, worldId: world.id, mapId: map.id, stageId, name, types };
  }

  /** Character of the campaign; `owner` = 'player' gives it to the player account. */
  async character(c: Campaign, name: string, opts: { owner?: 'player'; type?: string } = {}): Promise<Character> {
    const typeId = c.types[opts.type ?? (opts.owner ? 'Personnage joueur' : 'PNJ')] ?? Object.values(c.types)[0];
    const res = await this.gmApi.must<{ dto: { id: string } }>('POST', '/character', {
      name, type: { id: typeId }, campaign: { id: c.id }, ...(opts.owner ? { owner: { id: this.player.id } } : {}),
    });
    return { id: res.dto.id, name };
  }

  /** Puts a token of the character on the level, top-left corner at (x, y) in map pixels. */
  async token(characterId: string, stageId: string, x: number, y: number): Promise<{ id: string }> {
    return this.gmApi.must('POST', `/token/${characterId}/${stageId}`, { positionX: x, positionY: y, rotation: 0 });
  }
}
