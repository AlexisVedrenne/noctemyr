import { defineStore, acceptHMRUpdate } from 'pinia';
import type {
  InventoryItemDto,
  CreateInventoryItemDto,
  GiveInventoryItemDto,
} from 'src/interfaces/api/inventory/inventoryItemDto';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import { apiErrorMessage } from 'src/plugin/apiError';
import { campaignParams } from 'src/utils/campaignContext';

/**
 * Which inventory: a character's, or one token's own (`tokenId`) when the character's tokens do not
 * share one (`tokensShareInventory: false`). Build it with `inventoryRef`.
 */
export interface InventoryRef {
  characterId: string;
  tokenId?: string | null;
}

/** Inventory used by a token (or by the character when there is no token). */
export function inventoryRef(
  character: { id: string; tokensShareInventory?: boolean | null | undefined },
  token?: { id: string } | null,
): InventoryRef {
  return { characterId: character.id, tokenId: token && character.tokensShareInventory === false ? token.id : null };
}

/** Store key of an inventory. */
export function inventoryKey(ref: InventoryRef): string {
  return ref.tokenId ? `t:${ref.tokenId}` : ref.characterId;
}

const keyOfItem = (item: InventoryItemDto) => (item.tokenId ? `t:${item.tokenId}` : item.characterId);
// The campaign being played goes along: a shared character's inventory depends on it.
const params = (ref: InventoryRef) => ({ ...campaignParams(ref.characterId), ...(ref.tokenId ? { tokenId: ref.tokenId } : {}) });

export const InventoryStore = defineStore('inventory', {
  state: () => ({
    // inventoryKey → items
    items: {} as Record<string, InventoryItemDto[]>,
  }),

  actions: {
    async fetchInventory(ref: InventoryRef) {
      try {
        const { data } = await api.get<InventoryItemDto[]>(`character/${ref.characterId}/inventory`, { params: params(ref) });
        this.items[inventoryKey(ref)] = data;
      } catch (error: unknown) {
        notify.errorNotify(apiErrorMessage(error) || t('notify.inventory.loadError'));
      }
    },

    /** Drops every loaded inventory of a character (its sharing mode changed): reloaded on next view. */
    forgetCharacter(characterId: string) {
      for (const [key, list] of Object.entries(this.items)) {
        if (key === characterId || list.some((i) => i.characterId === characterId)) delete this.items[key];
      }
    },

    /** Adds an item; a refusal or a failure is thrown (the dialog shows it and keeps the input). */
    async addItem(ref: InventoryRef, dto: CreateInventoryItemDto, opts: { silent?: boolean } = {}): Promise<InventoryItemDto> {
      const { data } = await api.post<{ item: InventoryItemDto }>(`character/${ref.characterId}/inventory`, dto, { params: params(ref) });
      this.upsert(data.item);
      // Several items added at once (starting equipment) say it once, elsewhere.
      if (!opts.silent) notify.doneNotify(t('notify.inventory.added'));
      return data.item;
    },

    /** Saves an item from its edit dialog; a refusal or a failure is thrown (the dialog shows it, keeps the input). */
    async saveItem(ref: InventoryRef, itemId: string, dto: CreateInventoryItemDto): Promise<void> {
      const { data } = await api.put<{ item: InventoryItemDto }>(`character/${ref.characterId}/inventory/${itemId}`, dto, { params: campaignParams(ref.characterId) });
      this.upsert(data.item);
    },

    /** Saves an item; a failure is shown and the inventory reloaded. */
    async updateItem(ref: InventoryRef, itemId: string, dto: CreateInventoryItemDto): Promise<boolean> {
      try {
        const { data } = await api.put<{ item: InventoryItemDto }>(`character/${ref.characterId}/inventory/${itemId}`, dto, { params: campaignParams(ref.characterId) });
        this.upsert(data.item);
        return true;
      } catch (error: unknown) {
        notify.errorNotify(apiErrorMessage(error));
        await this.fetchInventory(ref);
        return false;
      }
    },

    async deleteItem(ref: InventoryRef, itemId: string): Promise<boolean> {
      try {
        await api.delete(`character/${ref.characterId}/inventory/${itemId}`, { params: campaignParams(ref.characterId) });
        this.removeEverywhere(itemId);
        notify.doneNotify(t('notify.inventory.deleted'));
        return true;
      } catch (error: unknown) {
        notify.errorNotify(apiErrorMessage(error));
        await this.fetchInventory(ref);
        return false;
      }
    },

    async pickupPin(ref: InventoryRef, pinId: string): Promise<InventoryItemDto | null> {
      try {
        const { data } = await api.post<{ item: InventoryItemDto }>(`character/${ref.characterId}/inventory/pickup/${pinId}`, undefined, { params: params(ref) });
        this.upsert(data.item);
        notify.doneNotify(t('notify.inventory.pickedUp'));
        return data.item;
      } catch (error: unknown) {
        notify.errorNotify(apiErrorMessage(error));
        return null;
      }
    },

    /**
     * Gives all or part of a stack to another inventory. The server may join an identical item
     * there, so both inventories are reloaded if they are on screen. Returns false on failure.
     */
    async giveItem(ref: InventoryRef, itemId: string, dto: GiveInventoryItemDto, target: InventoryRef): Promise<boolean> {
      try {
        await api.post(`character/${ref.characterId}/inventory/${itemId}/give`, dto, { params: campaignParams(ref.characterId) });
        notify.doneNotify(t('notify.inventory.given'));
        return true;
      } catch (error: unknown) {
        notify.errorNotify(apiErrorMessage(error));
        return false;
      } finally {
        await this.fetchInventory(ref);
        if (this.items[inventoryKey(target)]) await this.fetchInventory(target);
      }
    },

    upsert(item: InventoryItemDto) {
      const key = keyOfItem(item);
      const list = this.items[key];
      if (!list) return;
      const idx = list.findIndex((i) => i.id === item.id);
      if (idx === -1) list.push(item);
      else list[idx] = item;
    },

    removeEverywhere(itemId: string) {
      for (const key of Object.keys(this.items)) {
        const list = this.items[key]!;
        if (list.some((i) => i.id === itemId)) this.items[key] = list.filter((i) => i.id !== itemId);
      }
    },

    // Called by SignalR handlers (an item given is sent as removed + added / updated).
    realtimeItemAdded(item: InventoryItemDto) {
      this.upsert(item);
    },
    realtimeItemUpdated(item: InventoryItemDto) {
      this.upsert(item);
    },
    realtimeItemRemoved(itemId: string) {
      this.removeEverywhere(itemId);
    },
    realtimeItemGiven(item: InventoryItemDto) {
      this.removeEverywhere(item.id);
      this.upsert(item);
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(InventoryStore, import.meta.hot));
}
