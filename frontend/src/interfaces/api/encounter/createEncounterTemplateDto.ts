export interface CreateEncounterTemplateEntryDto {
  characterId: string;
  count: number;
}

export interface CreateEncounterTemplateDto {
  name: string;
  entries: CreateEncounterTemplateEntryDto[];
}
