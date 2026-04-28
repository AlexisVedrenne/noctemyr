import type { EncounterTemplateEntryDto } from './encounterTemplateEntryDto';

export interface EncounterTemplateDto {
  id: string;
  campaignId: string;
  name: string;
  entries: EncounterTemplateEntryDto[];
  createdAt: string;
  updatedAt: string;
}
