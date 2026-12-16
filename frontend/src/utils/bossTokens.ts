import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';

/** Tokens of boss characters taking part in the combat, in turn order (one per token, on this level). */
export function bossTokensInCombat(participants: CombatParticipantDto[], tokens: TokenDto[]): TokenDto[] {
  const byId = new Map(tokens.map((t) => [t.id, t]));
  const out: TokenDto[] = [];
  for (const p of participants) {
    const tk = p.tokenId ? byId.get(p.tokenId) : undefined;
    if (tk?.character?.isBoss && !out.includes(tk)) out.push(tk);
  }
  return out;
}
