import { inject, provide, type InjectionKey } from 'vue'
import { useSystemI18n } from '../../core/useSystemI18n'
import type { Ability } from '../data'
import { SPECIES_OPTIONS, type FeatKey } from '../progression'
import { useSrdTexts } from '../texts'
import { computed } from 'vue'
import { useWizardChoices } from './useWizardChoices'
import { useWizardDraft } from './useWizardDraft'
import { useWizardGear } from './useWizardGear'
import { useWizardScores, type WizardRolls } from './useWizardScores'

/** State of the guided creation, shared by its steps. */
function createWizard(rolls: WizardRolls) {
  const { st } = useSystemI18n('srd5e')
  const { nameOf, textOf } = useSrdTexts()
  const { d, reset } = useWizardDraft()
  const speciesOptions = computed(() => (d.speciesKey ? SPECIES_OPTIONS[d.speciesKey] ?? [] : []))
  const featName = (k: FeatKey) => nameOf(`feat.${k}`) || k
  const abilityName = (a: Ability) => st(`abilities.${a}`)

  return {
    st, nameOf, textOf, d, reset, speciesOptions, featName, abilityName,
    ...useWizardScores(d, rolls), ...useWizardChoices(d), ...useWizardGear(d),
  }
}

export type WizardContext = ReturnType<typeof createWizard>
const key: InjectionKey<WizardContext> = Symbol('srd5eWizard')

/** Called once by the wizard; its steps read the same state with `injectWizard`. */
export function provideWizard(rolls: WizardRolls): WizardContext {
  const context = createWizard(rolls)
  provide(key, context)
  return context
}

export function injectWizard(): WizardContext {
  const context = inject(key)
  if (!context) throw new Error('Step of the guided creation used outside of it')
  return context
}
