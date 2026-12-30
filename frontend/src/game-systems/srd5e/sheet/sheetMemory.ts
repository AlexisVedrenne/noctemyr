import { reactive } from 'vue'
import type { RollMode } from '../rules'

/** What a sheet remembers between two rolls, without saving it. */
export interface SheetMemory {
  /** Attacks whose last roll was a Critical Hit: their next damage doubles the dice. */
  crit: Record<string, boolean>
  /** Advantage / Disadvantage chosen at the top of the open sheet. */
  mode: RollMode
}
const memories = new Map<string, SheetMemory>()

/** One per sheet, whoever reads it: an attack from the shortcut bar and its damage from the sheet go together. */
export function sheetMemory(characterId: string | number, tokenId: string | null | undefined): SheetMemory {
  const key = `${characterId}|${tokenId ?? ''}`
  let memory = memories.get(key)
  if (!memory) memories.set(key, (memory = reactive<SheetMemory>({ crit: {}, mode: 'normal' })))
  return memory
}
