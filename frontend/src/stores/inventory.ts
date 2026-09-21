import { defineStore, acceptHMRUpdate } from 'pinia';
import type {
  InventoryItemDto,
  CreateInventoryItemDto,
  GiveInventoryItemDto,
} from 'src/interfaces/api/inventory/inventoryItemDto';
import { api } from 'src/boot/axios';
import axios from 'axios';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';

export const InventoryStore = defineStore('inventory', {
  state: () => ({
    // characterId → items
    items: {} as Record<string, InventoryItemDto[]>,
  }),

  actions: {
    async fetchInventory(characterId: string) {
      try {
        const { data } = await api.get(`character/${characterId}/inventory`);
        this.items[characterId] = data as InventoryItemDto[];
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('notify.inventory.loadError'));
        }
      }
    },

    async addItem(characterId: string, dto: CreateInventoryItemDto): Promise<InventoryItemDto | null> {
      try {
        const { data } = await api.post(`character/${characterId}/inventory`, dto);
        const item = data.item as InventoryItemDto;
        if (!this.items[characterId]) this.items[characterId] = [];
        this.items[characterId].push(item);
        notify.doneNotify(t('notify.inventory.added'));
        return item;
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('errors.generic'));
        }
        return null;
      }
    },

    async updateItem(
      characterId: string,
      itemId: string,
      dto: CreateInventoryItemDto,
    ): Promise<void> {
      try {
        const { data } = await api.put(`character/${characterId}/inventory/${itemId}`, dto);
        const updated = data.item as InventoryItemDto;
        const idx = (this.items[characterId] ?? []).findIndex((i) => i.id === itemId);
        if (idx !== -1) this.items[characterId]![idx] = updated;
        notify.doneNotify(t('notify.inventory.updated'));
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('errors.generic'));
        }
      }
    },

    async deleteItem(characterId: string, itemId: string): Promise<void> {
      try {
        await api.delete(`character/${characterId}/inventory/${itemId}`);
        this.items[characterId] = (this.items[characterId] ?? []).filter((i) => i.id !== itemId);
        notify.doneNotify(t('notify.inventory.deleted'));
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('errors.generic'));
        }
      }
    },

    async pickupPin(characterId: string, pinId: string): Promise<InventoryItemDto | null> {
      try {
        const { data } = await api.post(`character/${characterId}/inventory/pickup/${pinId}`);
        const item = data.item as InventoryItemDto;
        if (!this.items[characterId]) this.items[characterId] = [];
        if (!this.items[characterId].find((i) => i.id === item.id)) {
          this.items[characterId].push(item);
        }
        notify.doneNotify(t('notify.inventory.pickedUp'));
        return item;
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('errors.generic'));
        }
        return null;
      }
    },

    async giveItem(characterId: string, itemId: string, dto: GiveInventoryItemDto): Promise<void> {
      try {
        const { data } = await api.post(
          `character/${characterId}/inventory/${itemId}/give`,
          dto,
        );
        const given = data.item as InventoryItemDto;
        // Remove from source character
        this.items[characterId] = (this.items[characterId] ?? []).filter((i) => i.id !== itemId);
        // Add to target character if already loaded
        const targetId = dto.targetCharacterId;
        if (this.items[targetId]) {
          this.items[targetId].push(given);
        }
        notify.doneNotify(t('notify.inventory.given'));
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('errors.generic'));
        }
      }
    },

    // Called by SignalR handlers
    realtimeItemAdded(characterId: string, item: InventoryItemDto) {
      if (!this.items[characterId]) this.items[characterId] = [];
      if (!this.items[characterId].find((i) => i.id === item.id)) {
        this.items[characterId].push(item);
      }
    },
    realtimeItemUpdated(characterId: string, item: InventoryItemDto) {
      if (!this.items[characterId]) return;
      const idx = this.items[characterId].findIndex((i) => i.id === item.id);
      if (idx !== -1) this.items[characterId][idx] = item;
    },
    realtimeItemRemoved(characterId: string, itemId: string) {
      if (!this.items[characterId]) return;
      this.items[characterId] = this.items[characterId].filter((i) => i.id !== itemId);
    },
    realtimeItemGiven(fromCharacterId: string, toCharacterId: string, item: InventoryItemDto) {
      if (this.items[fromCharacterId]) {
        this.items[fromCharacterId] = this.items[fromCharacterId].filter((i) => i.id !== item.id);
      }
      if (this.items[toCharacterId]) {
        if (!this.items[toCharacterId].find((i) => i.id === item.id)) {
          this.items[toCharacterId].push(item);
        }
      }
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(InventoryStore, import.meta.hot));
}
