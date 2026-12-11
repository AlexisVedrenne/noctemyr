/**
 * Who plays in a world, built from its campaigns' members (WorldDto.campaigns):
 * colour, role (game master somewhere, or player) and their campaigns.
 */
import type { CampaignLightDto } from 'src/interfaces/api/world/campaignLightDto';
import { colorFor, initialOf } from 'src/components/home/homeModel';

export interface WorldMemberCampaign {
  id: string;
  name: string;
  gm: boolean;
}

export interface WorldMember {
  id: string;
  pseudo: string;
  initial: string;
  color: string;
  /** Runs at least one of the world's campaigns. */
  gm: boolean;
  campaigns: WorldMemberCampaign[];
}

const isGmRole = (role: string | null | undefined) => role === 'GameMaster' || role === 'Owner';

/** Members by pseudo; the world's owner is left out (shown apart, as its creator). */
export function toMembers(campaigns: CampaignLightDto[], ownerId: string | null): WorldMember[] {
  const byId = new Map<string, WorldMember & { chosen: string | null }>();
  for (const c of campaigns) {
    for (const p of c.players ?? []) {
      if (!p.id || p.id === ownerId) continue;
      let m = byId.get(p.id);
      if (!m) {
        m = { id: p.id, pseudo: p.pseudo ?? '', initial: initialOf(p.pseudo), color: '', chosen: null, gm: false, campaigns: [] };
        byId.set(p.id, m);
      }
      if (!m.chosen && p.color) m.chosen = p.color;
      const gm = isGmRole(p.campaignRole);
      m.gm ||= gm;
      m.campaigns.push({ id: c.id, name: c.name ?? '', gm });
    }
  }
  return [...byId.values()]
    .map(({ chosen, ...m }) => ({ ...m, color: colorFor(m.id, chosen), campaigns: m.campaigns.sort((a, b) => a.name.localeCompare(b.name)) }))
    .sort((a, b) => Number(b.gm) - Number(a.gm) || a.pseudo.localeCompare(b.pseudo));
}
