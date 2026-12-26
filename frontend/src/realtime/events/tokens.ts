import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { PublicSheetDto } from 'src/interfaces/api/world/publicSheetDto';
import type { TokenConditionDto } from 'src/interfaces/api/map/tokenConditionDto';
import type { ConditionDefinitionDto } from 'src/interfaces/api/map/conditionDefinitionDto';
import type { TokenUpdatedPayload } from 'src/interfaces/api/map/tokenUpdatedPayload';
import type { ServerEvents } from './serverEvents';

/** Tokens and their conditions. */
export interface TokenHandlers {
  onTokenCreated?: (stageId: string, token: TokenDto, originClientId: string) => void;
  onTokenUpdated?: (stageId: string, payload: TokenUpdatedPayload, originClientId: string) => void;
  onTokenDeleted?: (stageId: string, tokenId: string, originClientId: string) => void;
  onTokenMovedToStage?: (campaignId: string, sourceStageId: string, targetStageId: string, token: TokenDto, originClientId: string) => void;
  /** Own sheet of a token (unlinked character). Null = back to the sheet of the character, or a GM's character seen by a player (`publicSheet`). */
  onTokenSheetUpdated?: (stageId: string, tokenId: string, sheetData: string | null, originClientId: string, publicSheet?: PublicSheetDto | null) => void;
  onConditionAdded?: (stageId: string, tokenId: string, condition: TokenConditionDto, originClientId: string) => void;
  onConditionRemoved?: (stageId: string, tokenId: string, conditionId: string, originClientId: string) => void;
  onConditionDefinitionSaved?: (definition: ConditionDefinitionDto) => void;
  onConditionDefinitionDeleted?: (definitionId: string) => void;
}

export const tokenEvents: ServerEvents<TokenHandlers> = {
  TokenCreated: true,
  TokenUpdated: true,
  TokenDeleted: true,
  TokenMovedToStage: true,
  TokenSheetUpdated: true,
  ConditionAdded: true,
  ConditionRemoved: true,
  ConditionDefinitionSaved: true,
  ConditionDefinitionDeleted: true,
};
