import { defineAsyncComponent } from 'vue'
import { gameSystemRegistry } from '../core/GameSystemRegistry'
import { simpleJdrAdapter } from './adapter'

gameSystemRegistry.register({
  key: 'simple-jdr',
  label: 'Simple JDR',
  sheetComponent: defineAsyncComponent(() => import('./SimpleJdrCharacterSheet.vue')),
  adapter: simpleJdrAdapter,
})
