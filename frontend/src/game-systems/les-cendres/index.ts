import { defineAsyncComponent } from 'vue'
import { gameSystemRegistry } from '../core/GameSystemRegistry'
import { lesCendresAdapter } from './adapter'

gameSystemRegistry.register({
  key: 'les-cendres',
  label: 'Les Cendres',
  sheetComponent: defineAsyncComponent(() => import('./LesCendresCharacterSheet.vue')),
  adapter: lesCendresAdapter,
})
