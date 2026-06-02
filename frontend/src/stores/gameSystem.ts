import { defineStore, acceptHMRUpdate } from 'pinia'
import { api } from 'src/boot/axios'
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
      state.systems.find(s => s.key === key)?.label ?? key,

    visibleSystems: (state) =>
      state.systems.filter(s => s.isVisible && !s.isDeprecated),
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
