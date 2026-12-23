import { computed, ref } from 'vue'
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto'
import { useSystemI18n } from '../../core/useSystemI18n'
import { ABILITIES, BACKGROUNDS, type Ability } from '../data'
import { ARRAY_BY_CLASS, POINT_BUDGET, POINT_COST, STANDARD_ARRAY } from '../progression'
import { noScores, type ScoreMethod, type WizardDraft } from './useWizardDraft'

export interface WizardRolls {
  canRoll: boolean
  send: (formula: string, label: string) => Promise<ChatMessageDto | null>
}

/** Ability scores: Standard Array, Point Cost or 4d6, then the increases of the background. */
export function useWizardScores(d: WizardDraft, rolls: WizardRolls) {
  const { st } = useSystemI18n('srd5e')
  const rolling = ref(false)

  function setMethod(m: ScoreMethod) {
    d.method = m
    d.assign = noScores()
    d.pool = m === 'random' ? [] : [...STANDARD_ARRAY]
  }
  const usedIndexes = computed(() => new Set(Object.values(d.assign).filter((v): v is number => v != null)))
  const poolOptions = (a: Ability) => d.pool.map((v, i) => ({ value: i, label: String(v), disable: usedIndexes.value.has(i) && d.assign[a] !== i }))
  /** Standard Array by Class (or the rolled scores in that order). */
  function suggest() {
    if (!d.classKey) return
    const target = ARRAY_BY_CLASS[d.classKey]
    const order = [...d.pool.keys()].sort((i, j) => d.pool[j]! - d.pool[i]!)
    const ranks = ABILITIES.map((a, i) => ({ a, v: target[i]! })).sort((x, y) => y.v - x.v)
    const next: Record<string, number> = {}
    ranks.forEach((r, n) => { next[r.a] = order[n]! })
    d.assign = next as Record<Ability, number | null>
  }
  const pointsSpent = computed(() => ABILITIES.reduce((sum, a) => sum + (POINT_COST[d.points[a]] ?? 0), 0))
  function stepPoint(a: Ability, delta: number) {
    const v = d.points[a] + delta
    if (v < 8 || v > 15) return
    const cost = pointsSpent.value - (POINT_COST[d.points[a]] ?? 0) + (POINT_COST[v] ?? 0)
    if (cost > POINT_BUDGET) return
    d.points[a] = v
  }
  /** Random Generation: 4d6 keep the highest three, six times (rolled in the chat when in a game). */
  async function rollScores() {
    rolling.value = true
    const scores: number[] = []
    for (let i = 0; i < 6; i++) {
      if (rolls.canRoll) {
        const msg = await rolls.send('4d6kh3', `${st('wiz.method.random')} ${i + 1}/6`)
        scores.push(msg?.diceTotal ?? localRoll())
      } else scores.push(localRoll())
    }
    d.pool = scores
    d.assign = noScores()
    rolling.value = false
  }
  function localRoll(): number {
    const dice = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => (n % 6) + 1).sort((a, b) => b - a)
    return dice[0]! + dice[1]! + dice[2]!
  }
  const baseScores = computed((): Record<Ability, number | null> => Object.fromEntries(ABILITIES.map((a) => [a,
    d.method === 'pointBuy' ? d.points[a] : d.assign[a] != null ? d.pool[d.assign[a]]! : null])) as Record<Ability, number | null>)
  const bgAbilities = computed(() => (d.backgroundKey ? [...BACKGROUNDS[d.backgroundKey].abilities] : []))
  /** +2 / +1 or +1 to the three abilities of the background, none above 20. */
  const bonusOf = (a: Ability) => {
    if (!bgAbilities.value.includes(a)) return 0
    if (d.bonusMode === 'three') return 1
    return d.plus2 === a ? 2 : d.plus1 === a ? 1 : 0
  }
  const finalScores = computed(() => Object.fromEntries(ABILITIES.map((a) => [a, Math.min(20, (baseScores.value[a] ?? 0) + bonusOf(a))])) as Record<Ability, number>)
  function setPlus(which: 'plus2' | 'plus1', a: Ability) {
    d[which] = a
    if (which === 'plus2' && d.plus1 === a) d.plus1 = null
    if (which === 'plus1' && d.plus2 === a) d.plus2 = null
  }

  return {
    rolling, setMethod, poolOptions, suggest, pointsSpent, stepPoint, rollScores, baseScores, bgAbilities, finalScores, setPlus,
  }
}
