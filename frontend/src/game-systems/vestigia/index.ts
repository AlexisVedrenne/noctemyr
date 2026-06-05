import { defineAsyncComponent } from 'vue'
import { gameSystemRegistry } from '../core/GameSystemRegistry'
import { vestigiaAdapter } from './adapter'

gameSystemRegistry.register({
  key: 'vestigia',
  label: 'Vestigia',
  sheetComponent: defineAsyncComponent(() => import('./VestigiaCharacterSheet.vue')),
  adapter: vestigiaAdapter,
})
