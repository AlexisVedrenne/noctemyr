<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ABILITIES, SKILLS, SKILL_KEYS, type Ability, type Skill } from '../data'
import {
  abilityMod, checkAdvantage, isBackgroundSkill, saveAdvantage, saveBonus, saveFromFeature, saveProficient, skillBonus, skillLevel,
  testDisadvantage,
} from '../rules'
import { injectSheet } from './sheetContext'
import { Signed } from './SheetSigned'

/** Abilities and saving throws in six medallions, then the 18 skills in two even columns. */
const { s, st, cls, canEdit, canRoll, patch, rollD20, abilityName, advTitle, disTitle } = injectSheet()
const { locale } = useI18n()

const rollCheck = (e: MouseEvent, a: Ability) =>
  rollD20(e, abilityMod(s.value, a), st('roll.check', { ability: abilityName(a) }), testDisadvantage(s.value, a), checkAdvantage(s.value, a))
const rollSave = (e: MouseEvent, a: Ability) =>
  rollD20(e, saveBonus(s.value, a), st('roll.save', { ability: abilityName(a) }), testDisadvantage(s.value, a), saveAdvantage(s.value, a))
const rollSkill = (e: MouseEvent, k: Skill) =>
  rollD20(e, skillBonus(s.value, k), st('roll.skill', { skill: st(`skills.${k}`), ability: abilityName(SKILLS[k]) }), testDisadvantage(s.value, SKILLS[k], k), checkAdvantage(s.value, SKILLS[k], k))

function setScore(a: Ability, value: number) {
  void patch({ abilities: { [a]: Math.min(30, Math.max(1, Math.round(value))) } })
}
const classSave = (a: Ability) => (cls.value.saves as readonly Ability[]).includes(a) || saveFromFeature(s.value, a)
function toggleExtraSave(a: Ability) {
  if (classSave(a)) return
  const list = s.value.saveProfs.includes(a) ? s.value.saveProfs.filter((x) => x !== a) : [...s.value.saveProfs, a]
  void patch({ saveProfs: list })
}
/** none → proficiency → Expertise → none; a background skill stays at least proficient. */
function cycleSkill(k: Skill) {
  const level = skillLevel(s.value, k)
  const next = level === 2 ? (isBackgroundSkill(s.value, k) ? 1 : 0) : level + 1
  void patch({ skills: { [k]: next } })
}
/**
 * Skills ordered by ability, then by name (as the 2024 sheet): Str, Dex, Int fill the first column
 * (1 + 3 + 5) and Wis, Cha the second (5 + 4), nine rows each.
 */
const orderedSkills = computed(() => [...SKILL_KEYS].sort((a, b) =>
  ABILITIES.indexOf(SKILLS[a]) - ABILITIES.indexOf(SKILLS[b]) || st(`skills.${a}`).localeCompare(st(`skills.${b}`), locale.value)))
function profLabel(level: number, k?: Skill) {
  if (k && level === 1 && isBackgroundSkill(s.value, k)) return st('profBackground')
  return level === 2 ? st('profExpertise') : level === 1 ? st('profOn') : st('profNone')
}
/** The ability under the pointer: its medallion and its skills light up together. */
const hoverAbility = ref<Ability | null>(null)
</script>

<template>
  <div class="p5-abilities">
    <div v-for="a in ABILITIES" :key="a" class="p5-ab" :class="{ hl: hoverAbility === a }" @mouseenter="hoverAbility = a" @mouseleave="hoverAbility = null">
      <div class="p5-medal">
        <button type="button" class="p5-medal-btn" :disabled="!canRoll" :aria-label="st('roll.check', { ability: abilityName(a) })" @click="rollCheck($event, a)">
          <svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" class="p5-seal-shape" stroke-width="2.5" /><circle cx="26" cy="26" r="19.5" fill="none" class="p5-seal-inner" /></svg>
          <span class="p5-mod p5-num"><Signed :v="abilityMod(s, a)" /></span>
        </button>
        <component :is="canEdit ? 'button' : 'span'" :type="canEdit ? 'button' : undefined" class="p5-score" :aria-label="`${abilityName(a)} — ${st('score')} ${s.abilities[a]}`">
          {{ s.abilities[a] }}
          <q-popup-edit v-if="canEdit" :model-value="s.baseAbilities[a]" v-slot="scope" @save="(v: unknown) => setScore(a, Number(v))">
            <q-input v-model.number="scope.value" type="number" min="1" max="30" dense autofocus outlined dark :label="`${abilityName(a)} — ${st('score')}`" @keyup.enter="scope.set" />
          </q-popup-edit>
        </component>
        <span v-if="testDisadvantage(s, a).length" class="p5-dis p5-dis--corner" :title="disTitle(testDisadvantage(s, a))">▼</span>
      </div>
      <div class="p5-ab-name">{{ abilityName(a) }}<small>{{ st(`abbr.${a}`) }}</small></div>
      <div class="p5-row save" :class="{ prof: saveProficient(s, a) }">
        <button type="button" class="p5-mark" :disabled="!canEdit || classSave(a)" :aria-pressed="saveProficient(s, a)"
          :aria-label="`${st('save')} ${abilityName(a)} : ${saveProficient(s, a) ? st('profOn') : st('profNone')}`" @click="toggleExtraSave(a)">
          <q-tooltip v-if="classSave(a)">{{ st('saveClass') }}</q-tooltip>
        </button>
        <button type="button" class="p5-row-roll" :disabled="!canRoll" :aria-label="st('roll.save', { ability: abilityName(a) })" @click="rollSave($event, a)">
          <span class="p5-name">{{ st('saveShort') }}</span><span v-if="testDisadvantage(s, a).length" class="p5-dis" :title="disTitle(testDisadvantage(s, a))">▼</span><span v-if="saveAdvantage(s, a).length" class="p5-adv" :title="advTitle(saveAdvantage(s, a))">▲</span><span class="p5-bonus p5-num"><Signed :v="saveBonus(s, a)" /></span>
        </button>
      </div>
    </div>
  </div>

  <div class="p5-rule"><span>{{ st('skillsTitle') }}</span></div>
  <ul class="p5-skills">
    <li v-for="(k, i) in orderedSkills" :key="k" class="p5-row dnd-skill" :class="{ prof: skillLevel(s, k) >= 1, exp: skillLevel(s, k) === 2, first: i === 0 || SKILLS[orderedSkills[i - 1]!] !== SKILLS[k], hl: hoverAbility === SKILLS[k] }"
      @mouseenter="hoverAbility = SKILLS[k]" @mouseleave="hoverAbility = null">
      <button type="button" class="p5-mark" :disabled="!canEdit" :aria-label="`${st(`skills.${k}`)} : ${profLabel(skillLevel(s, k), k)}`" @click="cycleSkill(k)">
        <q-tooltip>{{ profLabel(skillLevel(s, k), k) }}</q-tooltip>
      </button>
      <button type="button" class="p5-row-roll" :disabled="!canRoll" @click="rollSkill($event, k)">
        <span class="p5-name">{{ st(`skills.${k}`) }}</span>
        <span v-if="testDisadvantage(s, SKILLS[k], k).length" class="p5-dis" :title="disTitle(testDisadvantage(s, SKILLS[k], k))">▼</span>
        <span v-if="checkAdvantage(s, SKILLS[k], k).length" class="p5-adv" :title="advTitle(checkAdvantage(s, SKILLS[k], k))">▲</span>
        <span v-if="isBackgroundSkill(s, k)" class="p5-src" :title="st('profBackground')">{{ st('bgShort') }}</span>
        <span class="p5-abbr">{{ st(`abbr.${SKILLS[k]}`) }}</span>
        <span class="p5-bonus p5-num"><Signed :v="skillBonus(s, k)" /></span>
      </button>
    </li>
  </ul>
  <div class="p5-legend">
    <span><i class="p5-mark" />{{ st('profNone') }}</span>
    <span class="prof"><i class="p5-mark" /><span>{{ st('profOn') }} (<Signed :v="s.proficiencyBonus" />)</span></span>
    <span class="exp"><i class="p5-mark" /><span>{{ st('profExpertise') }} (<Signed :v="2 * s.proficiencyBonus" />)</span></span>
    <span v-if="canEdit" class="p5-lbl">{{ st('legendHint') }}</span>
  </div>
</template>

<style scoped src="./sheet.css"></style>
<style scoped src="./attacks.css"></style>

<style scoped>
.p5-ab-name { font-family: 'New Rocker', Georgia, serif; font-weight: 400; }
.p5.mode-adv .p5-row-roll:not(:disabled):hover, .p5.mode-adv .p5-medal-btn:not(:disabled):hover { box-shadow: 0 0 0 2px var(--good); }
.p5.mode-dis .p5-row-roll:not(:disabled):hover, .p5.mode-dis .p5-medal-btn:not(:disabled):hover { box-shadow: 0 0 0 2px var(--bad); }
.p5-abilities { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; }
.p5-ab { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px 4px 4px; background: var(--paper-2); border: 1px solid var(--line); border-radius: 12px; transition: border-color 0.15s, box-shadow 0.15s; min-width: 0; }
.p5-ab.hl { border-color: var(--gold); box-shadow: 0 0 0 1px var(--gold); }
.p5-medal { position: relative; width: 56px; height: 56px; }
.p5-medal-btn { position: relative; width: 100%; height: 100%; border: 0; padding: 0; background: none; border-radius: 50%; }
.p5-medal-btn:not(:disabled) { cursor: pointer; }
.p5-medal-btn svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.p5-medal-btn:not(:disabled):hover .p5-seal-shape { stroke: var(--crimson); }
.p5-mod { position: relative; display: block; font-size: 1.55rem; line-height: 56px; text-align: center; }
.p5-score { position: absolute; left: 50%; bottom: -6px; transform: translateX(-50%); min-width: 26px; padding: 0 5px; border-radius: 999px; background: var(--seal); border: 1px solid var(--gold); font: 600 0.64rem/14px Inter, sans-serif; color: var(--ink); }
button.p5-score { cursor: pointer; }
.p5-ab-name { margin-top: 6px; font-size: 0.88rem; text-align: center; line-height: 1.05; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.p5-ab-name small { display: block; font: 600 0.56rem Inter, sans-serif; letter-spacing: 0.1em; color: var(--ink-3); }
.p5-row { display: flex; align-items: center; gap: 7px; padding: 0 4px; border-radius: 6px; font-size: 0.8rem; }
.p5-row.hl { background: color-mix(in srgb, var(--gold) 16%, transparent); }
.p5-row-roll { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 3px 4px; border: 0; border-radius: 6px; background: none; text-align: left; }
.p5-row-roll:not(:disabled) { cursor: pointer; }
.p5-row-roll:not(:disabled):hover { background: rgba(255, 255, 255, 0.3); }
.p5-name { flex: 1; min-width: 0; color: var(--ink-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.p5-bonus { font-size: 1rem; min-width: 26px; text-align: right; color: var(--ink-2); }
.p5-row.prof .p5-name, .p5-row.prof .p5-bonus, .p5-row.exp .p5-name, .p5-row.exp .p5-bonus { color: var(--ink); font-weight: 600; }
.p5-row.save { width: 100%; margin-top: 2px; border-top: 1px dotted var(--line); border-radius: 0 0 8px 8px; justify-content: center; font-size: 0.72rem; padding-top: 2px; }
.p5-row.save .p5-row-roll { flex: none; }
.p5-row.save .p5-name { flex: none; font-style: italic; }
.p5-mark { display: inline-block; width: 12px; height: 12px; flex: none; transform: rotate(45deg); border: 1.5px solid var(--ink-3); border-radius: 2px; background: transparent; padding: 0; }
button.p5-mark:not(:disabled) { cursor: pointer; }
button.p5-mark:not(:disabled):hover { border-color: var(--crimson); }
.p5-row.prof .p5-mark, .p5-legend .prof .p5-mark { background: var(--gold); border-color: var(--gold); }
.p5-row.exp .p5-mark, .p5-legend .exp .p5-mark { background: var(--crimson); border-color: var(--gold-hi); box-shadow: 0 0 0 2px var(--paper-2), 0 0 0 3.5px var(--gold); }
.p5-skills { list-style: none; margin: 0; padding: 0; columns: 2; column-gap: 14px; }
.p5-skills .p5-row { break-inside: avoid; }
.p5-skills .p5-row.first:not(:first-child) { margin-top: 4px; }
.p5-src { font-size: 0.58rem; color: var(--ink-3); border: 1px solid var(--line); border-radius: 4px; padding: 0 3px; }
.p5-abbr { font: 600 0.56rem Inter, sans-serif; letter-spacing: 0.08em; color: var(--ink-3); }
.p5-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; margin-top: 10px; font-size: 0.68rem; color: var(--ink-3); }
.p5-legend > span { display: inline-flex; align-items: center; gap: 7px; }
.p5-legend .p5-mark { width: 10px; height: 10px; }
@container sheet (max-width: 540px) {
  .p5-abilities { grid-template-columns: repeat(3, 1fr); }
}
/* Combat panel and phone: icons instead of words (full name in the tooltip and for screen readers) */
@container sheet (max-width: 420px) {
  .p5-abilities { gap: 6px; }
  .p5-medal { width: 46px; height: 46px; }
  .p5-mod { line-height: 46px; font-size: 1.25rem; }
  .p5-score { font-size: 0.58rem; line-height: 12px; bottom: -5px; min-width: 22px; }
  .p5-ab-name { font-size: 0.8rem; }
  .p5-skills { column-gap: 8px; }
  .p5-row { gap: 5px; padding: 0 2px; font-size: 0.72rem; }
  .p5-row-roll { gap: 4px; padding: 3px 2px; }
  .p5-bonus { font-size: 0.9rem; min-width: 20px; }
  .p5-src, .p5-abbr { display: none; }
  .p5-mark { width: 10px; height: 10px; }
}
@media (pointer: coarse) {
  @container sheet (max-width: 420px) {
    .p5-mark { width: 16px; height: 16px; }
  }
}
</style>
