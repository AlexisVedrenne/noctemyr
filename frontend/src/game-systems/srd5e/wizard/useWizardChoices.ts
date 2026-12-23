import { computed } from 'vue'
import { BACKGROUNDS, CLASSES, type Skill } from '../data'
import { FEATS, featureChoices, speciesChoices, type ChoiceDef, type FeatKey } from '../progression'
import type { Srd5eFeat } from '../types'
import type { WizardDraft } from './useWizardDraft'

/** Skills and level 1 choices of the class, the background and the species. */
export function useWizardChoices(d: WizardDraft) {
  const classSkillDef = computed((): ChoiceDef | null => {
    if (!d.classKey) return null
    const c = CLASSES[d.classKey].skillChoices
    return { kind: 'skills', count: c.count, ...(c.from ? { from: c.from } : {}) }
  })
  const bgSkills = computed((): Skill[] => (d.backgroundKey ? [...BACKGROUNDS[d.backgroundKey].skills] : []))
  const level1Choices = computed(() => (d.classKey ? featureChoices(d.classKey, 1).filter((c) => c.def.kind !== 'style') : []))
  const hasStyle = computed(() => !!d.classKey && featureChoices(d.classKey, 1).some((c) => c.def.kind === 'style'))
  const speciesChoiceList = computed(() => (d.speciesKey ? speciesChoices(d.speciesKey) : []))
  /** Skills proficient so far (background, class, species), for the next choices. */
  const proficientNow = computed((): Skill[] => [...new Set([...bgSkills.value, ...(d.classSkills as Skill[]), ...speciesChoiceList.value.flatMap((c) => (d.choices[c.key] ?? []) as Skill[])])])
  /** Proficient without counting this choice's own picks (so they stay toggleable). */
  const proficientExcept = (key: string): Skill[] => [...new Set([
    ...bgSkills.value, ...(key === 'class.skills' ? [] : d.classSkills as Skill[]),
    ...speciesChoiceList.value.filter((c) => c.key !== key).flatMap((c) => (d.choices[c.key] ?? []) as Skill[]),
  ])]
  const setChoice = (key: string, v: string[]) => { d.choices = { ...d.choices, [key]: v } }
  const feats = computed((): Srd5eFeat[] => {
    const list: Srd5eFeat[] = []
    if (d.versatile) list.push({ id: crypto.randomUUID(), key: d.versatile, source: 'species', level: 1, abilities: [] })
    for (const k of d.style) if ((FEATS as Record<string, unknown>)[k]) list.push({ id: crypto.randomUUID(), key: k as FeatKey, source: 'class', level: 1, abilities: [] })
    return list
  })

  return { classSkillDef, bgSkills, level1Choices, hasStyle, speciesChoiceList, proficientNow, proficientExcept, setChoice, feats }
}
