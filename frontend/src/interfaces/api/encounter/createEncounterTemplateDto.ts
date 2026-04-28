export interface CreateEncounterTemplateEntryDto {
  characterId: string;
  offsetX: number;
  offsetY: number;
  count: number;
}

export interface CreateEncounterTemplateDto {
  name: string;
  entries: CreateEncounterTemplateEntryDto[];
}
