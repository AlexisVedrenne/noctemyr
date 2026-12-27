import { defineStore, acceptHMRUpdate } from 'pinia'
import { api } from 'src/boot/axios'
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry'
import type { GameSystemDto, UpdateGameSystemDto } from 'src/interfaces/api/gameSystemDto'

export const GameSystemStore = defineStore('gameSystem', {
  state: () => ({
    systems: [] as GameSystemDto[],
    loaded: false,
  }),

  getters: {
    getByKey: (state) => (key: string) =>
      state.systems.find(s => s.key === key),

    getLabel: (state) => (key: string) =>
      gameSystemRegistry.getLabel(key, state.systems.find(s => s.key === key)?.label),

    /** Offered when creating a campaign (same rule as the server, EnsureOfferableAsync). */
    visibleSystems: (state) =>
      state.systems.filter(s => s.isVisible && !s.isDeprecated && s.hasImplementation),
  },

  actions: {
    async fetchAll() {
      const { data } = await api.get<GameSystemDto[]>('/gamesystems')
      this.systems = data
      this.loaded = true
    },

    async fetchAllAdmin() {
      const { data } = await api.get<GameSystemDto[]>('/gamesystems/admin')
      this.systems = data
      this.loaded = true
    },

    /** Full list of ids in the wanted order. Throws on failure. */
    async reorder(ids: string[]) {
      const { data } = await api.put<GameSystemDto[]>('/gamesystems/order', { ids })
      this.systems = data
    },

    async update(id: string, dto: UpdateGameSystemDto) {
      const { data } = await api.put<GameSystemDto>(`/gamesystems/${id}`, dto)
      const idx = this.systems.findIndex(s => s.id === id)
      if (idx !== -1) this.systems[idx] = data
      return data
    },
  },
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(GameSystemStore, import.meta.hot))
}
