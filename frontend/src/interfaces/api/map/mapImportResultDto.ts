/** Result of POST /campaign/{id}/maps/import. Mirror of DTOs/Map/MapImportResultDto.cs. */
export interface MapImportResultDto {
  mapsImported: number;
  stagesImported: number;
  wallsImported: number;
  roofsImported?: number;
  lightsImported: number;
  mediaFilesImported: number;
  warnings: string[];
}
