import type { ConditionDefinitionDto } from './conditionDefinitionDto';

export interface TokenConditionDto {
  id: string;
  tokenId: string;
  conditionDefinitionId: string;
  conditionDefinition: ConditionDefinitionDto;
  source?: string;
  duration?: number;
  appliedAt: string;
}
