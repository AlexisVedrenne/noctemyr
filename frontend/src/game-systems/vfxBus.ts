import type { VFXPayload } from './vfxTypes'

type Listener = (p: VFXPayload) => void
let listeners: Listener[] = []

export const vfxBus = {
  emit(p: VFXPayload) { listeners.forEach(l => l(p)) },
  on(l: Listener): () => void {
    listeners.push(l)
    return () => { listeners = listeners.filter(x => x !== l) }
  },
}
