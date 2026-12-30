import { computed } from 'vue';
import { CharacterStore } from 'src/stores/character';
import { CombatStore } from 'src/stores/combat';
import { MapStore } from 'src/stores/map';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';

export interface BossInCombat {
  id: string;
  participant: CombatParticipantDto;
  /** Null for a player who does not see it: its bar stays, read from the fight. */
  token: TokenDto | null;
  character: Pick<CharacterDto, 'hideNameForPlayers' | 'publicSheet'>;
}

/** Boss characters' tokens of this level taking part in the running combat, in turn order, one per token, in sight or not. */
export function useBossesInCombat(tokens: () => TokenDto[], isMJ: () => boolean) {
  const combat = CombatStore();
  const map = MapStore();
  const characters = CharacterStore();

  const bosses = computed<BossInCombat[]>(() => {
    if (!combat.hasActiveSession) return [];
    const byId = new Map(tokens().map((t) => [t.id, t]));
    // A GM has every token of the level: the missing ones are elsewhere. A player only has those in sight.
    const maybeUnseen = !isMJ() && combat.session?.mapStageId === map.currentStage?.id;
    const out = new Map<string, BossInCombat>();
    for (const participant of combat.orderedParticipants) {
      const id = participant.tokenId;
      if (!id) continue;
      const token = byId.get(id) ?? null;
      const character = token?.character
        ?? (maybeUnseen ? characters.currentCharacters.find((c) => c.id === participant.characterId) : undefined);
      if (character?.isBoss) out.set(id, { id, participant, token, character });
    }
    return [...out.values()];
  });
  const bossInCombat = computed(() => bosses.value.length > 0);
  return { bosses, bossInCombat };
}
