<script setup lang="ts">
// Sheet of an SRD creature: its stat block as in the SRD (official FR / EN texts), everything rollable — checks,
// saves, skills, initiative, attacks (then damage, doubled on a 20), saving throws it imposes with their DC and damage,
// Recharge, uses per day, Legendary Resistance and Legendary Actions counted. Also the preview of the catalog
// (no sheet: nothing to roll or spend).
import { computed, reactive, ref } from 'vue'
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto'
import { keptD20 } from 'src/utils/chatRoll'
import { useSystemI18n } from '../core/useSystemI18n'
import { ABILITIES, SKILLS, type Ability, type Skill } from './data'
import { creatureOf, type EntryMeta } from './creatures'
import { concentrationDc } from './spellcasting'
import { modOf, signed, type AdvReason, type DisReason } from './rules'
import { textBlocks, useCreatureTexts, useSpellTexts } from './texts'
import type { Srd5eSheet } from './types'

type Fields = Partial<Record<keyof Srd5eSheet, unknown>>
const props = withDefaults(defineProps<{
  creature: string
  sheet?: Srd5eSheet | null
  canEdit?: boolean
  canRoll?: boolean
  patch?: (fields: Fields) => Promise<void>
  send?: (formula: string, label: string) => Promise<ChatMessageDto | null>
  rollD20?: (e: MouseEvent | KeyboardEvent | undefined, bonus: number, label: string, reasons?: DisReason[], adv?: AdvReason[]) => Promise<ChatMessageDto | null>
}>(), { sheet: null, canEdit: false, canRoll: false })

const { st } = useSystemI18n('srd5e')
const { creaturesReady, creatureText } = useCreatureTexts()
const { spellName, spellText } = useSpellTexts()
const meta = computed(() => creatureOf(props.creature))
const text = computed(() => creatureText(props.creature))
const live = computed(() => !!props.sheet && !!props.rollD20 && !!props.send)
const rollable = computed(() => live.value && props.canRoll)
const editable = computed(() => !!props.sheet && !!props.patch && props.canEdit)
const s = computed(() => props.sheet)

// ── Numbers ────────────────────────────────────────────────────────────

const LABELS_TOP = new Set(['AC', 'CA', 'Initiative', 'HP', 'Pv', 'CR', 'FP', 'Skills', 'Compétences'])
/** Lines under the abilities, as written in the SRD (Speed apart, shown at the top). */
const lines = computed(() => (text.value?.f ?? []).filter(([l]) => !LABELS_TOP.has(l)))
const speedLine = computed(() => lines.value.find(([l]) => l === 'Speed' || l === 'Vitesse'))
const restLines = computed(() => lines.value.filter((x) => x !== speedLine.value))
const crLine = computed(() => text.value?.f.find(([l]) => l === 'CR' || l === 'FP')?.[1] ?? '')
const hpMax = computed(() => s.value?.pvMax ?? meta.value?.hp ?? 0)
const hpNow = computed(() => s.value?.pvCurrent ?? hpMax.value)
const skills = computed(() => Object.entries(meta.value?.sk ?? {}) as [Skill, number][])

// ── Rolls ──────────────────────────────────────────────────────────────

const name = computed(() => text.value?.n ?? props.creature)
const clean = (n: string) => n.replace(/\.\s*$/, '')
const rollCheck = (e: MouseEvent, a: Ability, i: number) => props.rollD20?.(e, modOf(meta.value!.ab[i]!), st('roll.check', { ability: st(`abilities.${a}`) }))
const rollSave = (e: MouseEvent, a: Ability, i: number) => props.rollD20?.(e, meta.value!.sv[i]!, st('roll.save', { ability: st(`abilities.${a}`) }))
const rollSkill = (e: MouseEvent, k: Skill, bonus: number) =>
  props.rollD20?.(e, bonus, st('roll.skill', { skill: st(`skills.${k}`), ability: st(`abilities.${SKILLS[k]}`) }))
const rollInitiative = (e: MouseEvent) => props.rollD20?.(e, meta.value!.i, st('roll.initiative'))

const crit = reactive<Record<string, boolean>>({})
const idOf = (si: number, ei: number) => `${si}.${ei}`
const typeName = (t: string) => st(`opt.damage.${t}`)
function doubled(dice: string): string {
  return dice.replace(/^(\d+)d(\d+)/, (_m, n: string, d: string) => `${Number(n) * 2}d${d}`)
}
async function attack(e: MouseEvent, si: number, ei: number, m: EntryMeta, entry: string) {
  spendUse(si, ei, m)
  const msg = await props.rollD20?.(e, m.a!, st('cr.attackRoll', { name: clean(entry) }))
  if (msg) crit[idOf(si, ei)] = keptD20(msg) === 20
}
async function damage(si: number, ei: number, dice: string, type: string, entry: string, save?: [Ability, number], half?: boolean) {
  const id = idOf(si, ei)
  const isCrit = !save && !!crit[id]
  const extra = save ? ` — ${st(half ? 'cr.saveHalf' : 'cr.saveInfo', { ability: st(`abbr.${save[0]}`), dc: save[1] })}` : ''
  await props.send?.(isCrit ? doubled(dice) : dice, `${st(isCrit ? 'roll.critDamage' : 'roll.damage', { name: clean(entry) })} (${typeName(type)})${extra}`)
}
const entryMeta = (si: number, ei: number) => meta.value?.x[si]?.e[ei] ?? null
/** Damage of a hit; the last damage button of an attack ends its critical. */
async function onHitDamage(si: number, ei: number, di: number, dice: string, type: string, entry: string) {
  const m = entryMeta(si, ei)
  spendUse(si, ei, m ?? {})
  await damage(si, ei, dice, type, entry)
  if (di === (m?.d?.length ?? 1) - 1) crit[idOf(si, ei)] = false
}
/** Damage of a saving throw it imposes (the entry's Recharge is spent). */
async function onSaveDamage(si: number, ei: number, dice: string, type: string, entry: string) {
  const m = entryMeta(si, ei)
  if (!m) return
  await useSave(si, ei, m)
  await damage(si, ei, dice, type, entry, m.sv, !!m.h)
}

// ── Uses: Recharge, per day, Legendary Resistance / Actions ────────────

const uses = computed(() => s.value?.featureUses ?? {})
const spent = (k: string) => uses.value[k] ?? 0
async function setUse(k: string, n: number) {
  if (!editable.value) return
  const next = { ...uses.value }
  if (n > 0) next[k] = n; else delete next[k]
  await props.patch!({ featureUses: next })
}
/** An entry with a Recharge or uses per day is spent when it is used (its attack or its damage). */
function spendUse(si: number, ei: number, m: EntryMeta) {
  if (m.r != null && !spent(`rc:${idOf(si, ei)}`)) void setUse(`rc:${idOf(si, ei)}`, 1)
}
async function useSave(si: number, ei: number, m: EntryMeta) {
  if (m.r != null) await setUse(`rc:${idOf(si, ei)}`, 1)
}
async function rechargeRoll(si: number, ei: number, m: EntryMeta, entry: string) {
  const msg = await props.send?.('1d6', st('cr.rechargeRoll', { name: clean(entry), n: m.r }))
  if (msg?.diceTotal != null && msg.diceTotal >= (m.r ?? 7)) await setUse(`rc:${idOf(si, ei)}`, 0)
}
const legendaryResistance = computed(() => meta.value?.x.flatMap((x) => x.e).find((e) => e.lr)?.lr ?? 0)

const pips = (k: string, max: number) => Array.from({ length: max }, (_, i) => i < spent(k))
const togglePip = (k: string, i: number) => setUse(k, spent(k) > i ? i : i + 1)

// ── Hit Points ─────────────────────────────────────────────────────────

const amount = ref<number | null>(null)
async function applyDamage() {
  const v = s.value
  const n = Math.max(0, Math.round(amount.value ?? 0))
  if (!v || !n || !editable.value) return
  const absorbed = Math.min(v.hpTemp, n)
  const rest = n - absorbed
  const fields: Fields = { hpTemp: v.hpTemp - absorbed, pvCurrent: Math.max(0, v.pvCurrent - rest) }
  if (v.concentration) {
    if (v.pvCurrent - rest <= 0) { fields.concentration = null; fields.concentrationDc = 0 }
    else fields.concentrationDc = Math.max(v.concentrationDc, concentrationDc(n))
  }
  amount.value = null
  await props.patch!(fields)
}
async function applyHeal() {
  const v = s.value
  const n = Math.max(0, Math.round(amount.value ?? 0))
  if (!v || !n || !editable.value) return
  amount.value = null
  await props.patch!({ pvCurrent: Math.min(v.pvMax, v.pvCurrent + n) })
}
/** Back to full: Hit Points, uses, Recharge, Legendary Actions (between two fights). */
const restore = () => props.patch?.({ pvCurrent: hpMax.value, hpTemp: 0, featureUses: {}, concentration: null, concentrationDc: 0 })
const hpPercent = computed(() => (hpMax.value > 0 ? Math.min(100, (hpNow.value / hpMax.value) * 100) : 0))

// ── Texts ──────────────────────────────────────────────────────────────

const openSpell = reactive<Record<string, boolean>>({})
const pieces = (p: string) => p.split(/(\*\*.+?\*\*)/).filter(Boolean).map((t) => (t.startsWith('**') ? { b: true, t: t.slice(2, -2) } : { b: false, t }))
const sectionTitle = (k: string, fallback: string) => st(`cr.sec.${k}`) || fallback
</script>

<template>
  <div class="sb" :data-creature="creature">
    <p v-if="!creaturesReady || !meta || !text" class="sb-faint">{{ st('cr.loading') }}</p>
    <template v-else>
      <header class="sb-head">
        <div>
          <h3 class="sb-name">{{ name }}</h3>
          <p class="sb-type">{{ text.ty }}</p>
        </div>
        <span class="sb-cr" :title="st('cr.crTitle')">{{ st('cr.crShort') }} {{ crLine }}</span>
      </header>

      <div class="sb-top">
        <span class="sb-stat dnd-ac-val-wrap"><b>{{ st('cr.ac') }}</b> <span class="dnd-ac-val">{{ s?.ac ?? meta.ac }}</span></span>
        <component :is="rollable ? 'button' : 'span'" :type="rollable ? 'button' : undefined" class="sb-stat sb-roll" :aria-label="st('roll.initiative')" @click="rollable && rollInitiative($event)">
          <b>{{ st('cr.initiative') }}</b> {{ signed(meta.i) }} ({{ 10 + meta.i }})
        </component>
        <span class="sb-stat"><b>{{ st('cr.hp') }}</b> {{ hpNow }} / {{ hpMax }}<template v-if="s?.hpTemp"> +{{ s.hpTemp }}</template>
          <small v-if="meta.hd"> ({{ s?.hpRolled ? st('cr.rolled') : meta.hd }})</small></span>
      </div>
      <div v-if="s" class="sb-hpbar" :class="{ down: hpNow <= 0 }"><i :style="{ width: `${hpPercent}%` }" /></div>
      <div v-if="editable" class="sb-hp-edit">
        <input v-model.number="amount" type="number" min="0" :aria-label="st('cr.amount')" @keyup.enter="applyDamage">
        <button type="button" class="sb-btn bad" @click="applyDamage">{{ st('cr.damage') }}</button>
        <button type="button" class="sb-btn good" @click="applyHeal">{{ st('cr.heal') }}</button>
        <button type="button" class="sb-btn" :title="st('cr.restoreTip')" @click="restore">{{ st('cr.restore') }}</button>
      </div>
      <p v-if="s?.concentration && s.concentrationDc > 0" class="sb-warn">{{ st('sp.concCheck', { dc: s.concentrationDc }) }}</p>
      <p v-if="speedLine" class="sb-line"><b>{{ speedLine[0] }}</b> {{ speedLine[1] }}</p>

      <table class="sb-abilities">
        <tr>
          <th />
          <th v-for="a in ABILITIES" :key="a" scope="col">{{ st(`abbr.${a}`) }}</th>
        </tr>
        <tr>
          <th scope="row">{{ st('cr.score') }}</th>
          <td v-for="(a, i) in ABILITIES" :key="a">{{ meta.ab[i] }}</td>
        </tr>
        <tr>
          <th scope="row">{{ st('cr.mod') }}</th>
          <td v-for="(a, i) in ABILITIES" :key="a">
            <button v-if="rollable" type="button" class="sb-roll" :aria-label="st('roll.check', { ability: st(`abilities.${a}`) })" @click="rollCheck($event, a, i)">{{ signed(modOf(meta.ab[i]!)) }}</button>
            <template v-else>{{ signed(modOf(meta.ab[i]!)) }}</template>
          </td>
        </tr>
        <tr>
          <th scope="row">{{ st('cr.save') }}</th>
          <td v-for="(a, i) in ABILITIES" :key="a">
            <button v-if="rollable" type="button" class="sb-roll" :aria-label="st('roll.save', { ability: st(`abilities.${a}`) })" @click="rollSave($event, a, i)">{{ signed(meta.sv[i]!) }}</button>
            <template v-else>{{ signed(meta.sv[i]!) }}</template>
          </td>
        </tr>
      </table>

      <p v-if="skills.length" class="sb-line">
        <b>{{ st('cr.skills') }}</b>
        <template v-for="([k, b], i) in skills" :key="k">
          <button v-if="rollable" type="button" class="sb-chip" @click="rollSkill($event, k, b)">{{ st(`skills.${k}`) }} {{ signed(b) }}</button>
          <span v-else>{{ st(`skills.${k}`) }} {{ signed(b) }}{{ i < skills.length - 1 ? ',' : '' }}</span>
        </template>
      </p>
      <p v-for="[l, v] in restLines" :key="l" class="sb-line"><b>{{ l }}</b> {{ v }}</p>

      <div v-if="legendaryResistance && s" class="sb-uses">
        <span>{{ st('cr.legendaryResistance') }}</span>
        <span class="sb-pips"><button v-for="(on, i) in pips('lres', legendaryResistance)" :key="i" type="button" :class="{ used: on }" :disabled="!editable" :aria-label="st('cr.useOne')" @click="togglePip('lres', i)" /></span>
      </div>

      <section v-for="(sec, si) in text.x" :key="si" class="sb-sec">
        <h4>{{ sectionTitle(meta.x[si]?.k ?? '', sec.t) }}</h4>
        <div v-if="meta.x[si]?.k === 'legendary' && meta.la && s" class="sb-uses">
          <span>{{ st('cr.legendaryUses') }}</span>
          <span class="sb-pips"><button v-for="(on, i) in pips('legendary', meta.la)" :key="i" type="button" :class="{ used: on }" :disabled="!editable" :aria-label="st('cr.useOne')" @click="togglePip('legendary', i)" /></span>
        </div>
        <p v-for="(p, pi) in sec.i" :key="`i${pi}`" class="sb-intro">{{ p }}</p>
        <div v-for="([en, et], ei) in sec.e" :key="ei" class="sb-entry" :class="{ spent: meta.x[si]?.e[ei]?.r != null && !!spent(`rc:${si}.${ei}`) }">
          <p><b class="sb-entry-name">{{ en }}</b> {{ et }}</p>
          <template v-if="meta.x[si]?.e[ei]">
            <div v-if="s" class="sb-acts">
              <!-- Uses per day -->
              <span v-if="meta.x[si]!.e[ei]!.u" class="sb-pips small" :title="st('cr.perDay', { n: meta.x[si]!.e[ei]!.u })">
                <button v-for="(on, i) in pips(`use:${si}.${ei}`, meta.x[si]!.e[ei]!.u!)" :key="i" type="button" :class="{ used: on }" :disabled="!editable" :aria-label="st('cr.useOne')" @click="togglePip(`use:${si}.${ei}`, i)" />
              </span>
              <!-- Recharge -->
              <template v-if="meta.x[si]!.e[ei]!.r != null">
                <span class="sb-state" :class="{ off: !!spent(`rc:${si}.${ei}`) }">{{ spent(`rc:${si}.${ei}`) ? st('cr.spent') : st('cr.ready') }}</span>
                <button v-if="spent(`rc:${si}.${ei}`) && meta.x[si]!.e[ei]!.r! > 0 && rollable" type="button" class="sb-btn" @click="rechargeRoll(si, ei, meta.x[si]!.e[ei]!, en)">{{ st('cr.recharge', { n: meta.x[si]!.e[ei]!.r }) }}</button>
                <button v-else-if="spent(`rc:${si}.${ei}`) && editable" type="button" class="sb-btn" @click="setUse(`rc:${si}.${ei}`, 0)">{{ st('cr.regained') }}</button>
              </template>
              <template v-if="rollable">
                <button v-if="meta.x[si]!.e[ei]!.a != null" type="button" class="sb-btn on dnd-attack" @click="attack($event, si, ei, meta.x[si]!.e[ei]!, en)">
                  {{ st('cr.attack', { n: signed(meta.x[si]!.e[ei]!.a!) }) }}
                </button>
                <button v-for="([d, t], di) in meta.x[si]!.e[ei]!.d ?? []" :key="`d${di}`" type="button" class="sb-btn" :class="{ crit: crit[`${si}.${ei}`] }"
                  @click="onHitDamage(si, ei, di, d, t, en)">
                  {{ crit[`${si}.${ei}`] ? doubled(d) : d }} {{ typeName(t) }}
                </button>
                <span v-if="meta.x[si]!.e[ei]!.sv" class="sb-dc">{{ st('cr.saveInfo', { ability: st(`abbr.${meta.x[si]!.e[ei]!.sv![0]}`), dc: meta.x[si]!.e[ei]!.sv![1] }) }}</span>
                <button v-for="([d, t], di) in meta.x[si]!.e[ei]!.f ?? []" :key="`f${di}`" type="button" class="sb-btn"
                  @click="onSaveDamage(si, ei, d, t, en)">
                  {{ d }} {{ typeName(t) }}
                </button>
              </template>
            </div>
            <div v-if="meta.x[si]!.e[ei]!.sp?.length" class="sb-spells">
              <button v-for="k in meta.x[si]!.e[ei]!.sp" :key="k" type="button" class="sb-chip" :aria-expanded="!!openSpell[`${si}.${ei}.${k}`]" @click="openSpell[`${si}.${ei}.${k}`] = !openSpell[`${si}.${ei}.${k}`]">{{ spellName(k) }}</button>
              <template v-for="k in meta.x[si]!.e[ei]!.sp" :key="`t${k}`">
                <div v-if="openSpell[`${si}.${ei}.${k}`] && spellText(k)" class="sb-spell-text">
                  <b>{{ spellName(k) }}</b> — {{ spellText(k)!.ct }} · {{ spellText(k)!.r }} · {{ spellText(k)!.d }}
                  <template v-for="(b, bi) in textBlocks(spellText(k)!.t)" :key="bi">
                    <p v-if="b.kind === 'p'"><template v-for="(pc, j) in pieces(b.text)" :key="j"><strong v-if="pc.b">{{ pc.t }}</strong><template v-else>{{ pc.t }}</template></template></p>
                  </template>
                </div>
              </template>
            </div>
          </template>
        </div>
      </section>
      <p class="sb-xp">{{ st('cr.xp', { xp: meta.xp.toLocaleString(), pb: meta.pb }) }}</p>
    </template>
  </div>
</template>

<style scoped>
.sb { color: var(--ink, #2b1d10); font-size: 0.82rem; line-height: 1.4; }
.sb-faint { opacity: 0.7; }
.sb-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; border-bottom: 2px solid var(--crimson, #7a1f12); padding-bottom: 4px; }
.sb-name { margin: 0; font: 400 1.35rem 'New Rocker', Georgia, serif; color: var(--crimson, #7a1f12); }
.sb-type { margin: 0; font-style: italic; font-size: 0.78rem; }
.sb-cr { font-size: 0.72rem; padding: 2px 8px; border: 1px solid var(--gold, #b8862b); border-radius: 999px; white-space: nowrap; }
.sb-top { display: flex; flex-wrap: wrap; gap: 6px 14px; margin: 8px 0 4px; }
.sb-stat b { color: var(--crimson, #7a1f12); }
.sb-stat small { opacity: 0.7; }
.sb-roll { border: 0; background: none; padding: 0 2px; font: inherit; color: inherit; cursor: pointer; border-bottom: 1px dotted var(--gold, #b8862b); }
.sb-roll:hover { color: var(--crimson, #7a1f12); }
.sb-hpbar { height: 6px; border-radius: 3px; background: rgba(0, 0, 0, 0.12); overflow: hidden; margin-bottom: 6px; }
.sb-hpbar i { display: block; height: 100%; background: var(--good, #3f7a3a); transform-origin: left; }
.sb-hpbar.down i { background: var(--bad, #a33); }
.sb-hp-edit { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 6px; }
.sb-hp-edit input { width: 70px; padding: 3px 6px; border-radius: 7px; border: 1px solid var(--line, #c9b38a); background: var(--seal, #f6ecd5); color: inherit; font: 600 0.8rem Inter, sans-serif; }
.sb-btn { border: 1px solid var(--line, #c9b38a); background: var(--seal, #f6ecd5); border-radius: 8px; padding: 3px 9px; font-size: 0.74rem; cursor: pointer; color: inherit; }
.sb-btn:hover { border-color: var(--gold, #b8862b); }
.sb-btn.on { border-color: var(--crimson, #7a1f12); color: var(--crimson, #7a1f12); font-weight: 600; }
.sb-btn.bad { color: var(--bad, #a33); }
.sb-btn.good { color: var(--good, #3f7a3a); }
.sb-btn.crit { background: var(--crimson, #7a1f12); color: #fff; }
.sb-warn { color: var(--crimson, #7a1f12); font-weight: 600; margin: 2px 0 6px; }
.sb-line { margin: 2px 0; }
.sb-line b { color: var(--crimson, #7a1f12); }
.sb-abilities { width: 100%; border-collapse: collapse; margin: 8px 0; text-align: center; font-size: 0.78rem; }
.sb-abilities th, .sb-abilities td { padding: 2px 3px; border-bottom: 1px solid var(--line, #c9b38a); }
.sb-abilities th { color: var(--crimson, #7a1f12); font-weight: 600; }
.sb-abilities th[scope='row'] { text-align: left; font-weight: 400; font-size: 0.68rem; opacity: 0.8; }
.sb-chip { border: 1px solid var(--line, #c9b38a); background: var(--seal, #f6ecd5); border-radius: 999px; padding: 1px 8px; margin: 2px 3px 2px 0; font-size: 0.74rem; cursor: pointer; color: inherit; }
.sb-chip:hover { border-color: var(--gold, #b8862b); }
.sb-uses { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 6px 0; font-size: 0.74rem; }
.sb-pips { display: inline-flex; gap: 4px; }
.sb-pips button { width: 13px; height: 13px; padding: 0; border-radius: 50%; background: var(--gold, #b8862b); border: 1px solid var(--gold, #b8862b); cursor: pointer; }
.sb-pips.small button { width: 10px; height: 10px; }
.sb-pips button.used { background: transparent; }
.sb-pips button:disabled { cursor: default; }
.sb-sec h4 { margin: 10px 0 4px; font: 400 1.05rem 'New Rocker', Georgia, serif; color: var(--crimson, #7a1f12); border-bottom: 1px solid var(--crimson, #7a1f12); }
.sb-intro { margin: 0 0 4px; font-style: italic; }
.sb-entry { margin-bottom: 6px; }
.sb-entry p { margin: 0; }
.sb-entry.spent .sb-entry-name { opacity: 0.55; text-decoration: line-through; }
.sb-entry-name { font-style: italic; }
.sb-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin-top: 3px; }
.sb-state { font-size: 0.68rem; padding: 1px 7px; border-radius: 999px; border: 1px solid var(--good, #3f7a3a); color: var(--good, #3f7a3a); }
.sb-state.off { border-color: var(--bad, #a33); color: var(--bad, #a33); }
.sb-dc { font-size: 0.72rem; font-weight: 600; }
.sb-spells { margin-top: 3px; }
.sb-spell-text { margin: 4px 0; padding: 6px 8px; border-left: 2px solid var(--gold, #b8862b); font-size: 0.76rem; }
.sb-spell-text p { margin: 3px 0 0; }
.sb-xp { margin-top: 8px; font-size: 0.7rem; opacity: 0.75; }
</style>
