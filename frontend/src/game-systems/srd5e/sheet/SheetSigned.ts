import { h, type FunctionalComponent } from 'vue'

/** A number in Gloock with its sign in Inter (Gloock's + is too thin to read). */
export const Signed: FunctionalComponent<{ v: number }> = (p) => [
  h('span', { class: 'p5-sign' }, p.v < 0 ? '−' : '+'),
  String(Math.abs(p.v)),
]
