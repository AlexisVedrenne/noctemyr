/** Dice rolled here (not by the chat): attacks on a target, healing. */
export function d20() { return Math.floor(Math.random() * 20) + 1 }
export function evalFormula(formula: string): { total: number; detail: string } {
  const m = formula.match(/^(\d+)d(\d+)([+-]\d+)?$/)
  if (!m) return { total: 0, detail: '?' }
  const count = parseInt(m[1]!), sides = parseInt(m[2]!), bonus = m[3] ? parseInt(m[3]) : 0
  const rolls: number[] = []
  for (let i = 0; i < count; i++) rolls.push(Math.floor(Math.random() * sides) + 1)
  const diceSum = rolls.reduce((a, b) => a + b, 0)
  const total = Math.max(1, diceSum + bonus)
  const rollPart = count === 1 ? `${rolls[0]}` : `[${rolls.join('+')}]=${diceSum}`
  const bonusPart = bonus > 0 ? `+${bonus}` : bonus < 0 ? `${bonus}` : ''
  return { total, detail: `${rollPart}${bonusPart}` }
}
