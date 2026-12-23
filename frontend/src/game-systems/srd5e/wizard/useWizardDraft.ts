import { reactive } from 'vue'
import { ABILITIES, type Ability, type BackgroundKey, type ClassKey, type SpeciesKey } from '../data'
import { STANDARD_ARRAY, type FeatKey } from '../progression'

export const STEPS = ['class', 'origin', 'abilities', 'choices', 'equipment', 'summary'] as const
export type Step = (typeof STEPS)[number]
export type ScoreMethod = 'standard' | 'pointBuy' | 'random'

/** No score given to any ability yet. */
export const noScores = () => Object.fromEntries(ABILITIES.map((a) => [a, null])) as Record<Ability, number | null>

const emptyDraft = () => ({
  classKey: null as ClassKey | null,
  backgroundKey: null as BackgroundKey | null,
  speciesKey: null as SpeciesKey | null,
  speciesOption: null as string | null,
  size: 'medium' as 'small' | 'medium',
  languages: [] as string[],
  method: 'standard' as ScoreMethod,
  pool: [...STANDARD_ARRAY] as number[],
  /** Index in the pool given to each ability (Standard Array, Random Generation). */
  assign: noScores(),
  /** Point Cost scores. */
  points: Object.fromEntries(ABILITIES.map((a) => [a, 8])) as Record<Ability, number>,
  bonusMode: 'two' as 'two' | 'three',
  plus2: null as Ability | null,
  plus1: null as Ability | null,
  classSkills: [] as string[],
  choices: {} as Record<string, string[]>,
  style: [] as string[],
  versatile: null as FeatKey | null,
  classEquip: 0,
  bgEquip: 0,
})

/** What the player has chosen so far in the guided creation. */
export function useWizardDraft() {
  const d = reactive(emptyDraft())
  const reset = () => { Object.assign(d, emptyDraft()) }
  return { d, reset }
}
export type WizardDraft = ReturnType<typeof useWizardDraft>['d']
