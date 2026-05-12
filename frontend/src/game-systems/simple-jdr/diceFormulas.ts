import type { SimpleJdrSheet, StatKey } from './types'
import { WEAPONS } from './types'

function sign(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`
}

function weaponDice(sheet: SimpleJdrSheet): string {
  return sheet.weapon ? WEAPONS[sheet.weapon].dice : '1d4'
}

export function rollInitiative(sheet: SimpleJdrSheet): string {
  return `1d20${sign(sheet.agilite)}`
}

export function rollAttackMelee(sheet: SimpleJdrSheet): string {
  return `1d20${sign(sheet.force)}`
}

export function rollAttackRange(sheet: SimpleJdrSheet): string {
  return `1d20${sign(sheet.agilite)}`
}

export function rollDamageMelee(sheet: SimpleJdrSheet): string {
  return `${weaponDice(sheet)}${sign(sheet.force)}`
}

export function rollDamageRange(sheet: SimpleJdrSheet): string {
  return `${weaponDice(sheet)}${sign(sheet.agilite)}`
}

export function rollCheck(sheet: SimpleJdrSheet, stat: StatKey): string {
  return `1d20${sign(sheet[stat])}`
}

export function rollSpell(sheet: SimpleJdrSheet): string {
  return `1d20${sign(sheet.esprit)}`
}

export function rollDeathSave(): string {
  return '1d20'
}
