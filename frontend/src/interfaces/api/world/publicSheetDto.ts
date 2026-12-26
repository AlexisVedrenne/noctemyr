import { z } from 'zod';

/** What a player gets instead of the sheet of a GM's character. Its presence says the sheet is hidden. */
export const PublicSheetDtoSchema = z.object({
  /** Absent when the campaign hides it, or when the character has no sheet yet. */
  defense: z.number().nullable().optional(),
  /** Boss only: share of the HP left (0 to 100). */
  hpPercent: z.number().nullable().optional(),
});

export type PublicSheetDto = z.infer<typeof PublicSheetDtoSchema>;
