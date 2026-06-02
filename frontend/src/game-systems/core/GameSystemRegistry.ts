import type { Component } from 'vue'
import type { IGameSystemAdapter } from './IGameSystemAdapter'

export interface GameSystemFrontend {
  key: string
  label: string
  sheetComponent: Component
  adapter: IGameSystemAdapter
}

class GameSystemFrontendRegistry {
  private readonly map = new Map<string, GameSystemFrontend>()

  register(def: GameSystemFrontend): void {
    if (this.map.has(def.key)) {
      console.warn(`[GameSystemRegistry] Already registered: ${def.key}`)
      return
    }
    this.map.set(def.key, def)
  }

  get(key: string): GameSystemFrontend | undefined {
    return this.map.get(key)
  }

  getLabel(key: string): string {
    return this.map.get(key)?.label ?? key
  }

  has(key: string): boolean {
    return this.map.has(key)
  }
}

export const gameSystemRegistry = new GameSystemFrontendRegistry()
