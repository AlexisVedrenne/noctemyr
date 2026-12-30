import { defineStore, acceptHMRUpdate } from 'pinia';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { PublicSheetDto } from 'src/interfaces/api/world/publicSheetDto';
import type { TokenConditionDto } from 'src/interfaces/api/map/tokenConditionDto';
import { api } from 'src/boot/axios';
import axios from 'axios';
import { campaignParams } from 'src/utils/campaignContext';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import { apiErrorMessage } from 'src/plugin/apiError';
import type { ConditionDefinitionDto } from 'src/interfaces/api/map/conditionDefinitionDto';

/** Last save under way of each token: two at once could reach the server in the wrong order. */
const saving = new Map<string, Promise<boolean>>();
/** Save waiting for it: it will take the latest position, no need for another. */
const waiting = new Map<string, Promise<boolean>>();

export const TokenStore = defineStore('token', {
  state: () => ({
    tokensByStage: {} as Record<string, TokenDto[]>,
    selected: { stageId: null as string | null, tokenId: null as string | null },
    _pendingUpdates: {} as Record<string, { stageId: string; tokenId: string }>,
    _flushTimer: null as ReturnType<typeof setTimeout> | null,
  }),

  getters: {
    getTokensByStage: (state) => (stageId: string | null | undefined) =>
      stageId ? state.tokensByStage[stageId] || [] : [],
    allTokens: (state) => (Object.values(state.tokensByStage)).flat(),
  },

  actions: {
    replaceStageTokens(stageId: string, tokens: TokenDto[]) {
      this.tokensByStage[stageId] = tokens;
    },
    addToken(stageId: string, token: TokenDto) {
      if (!this.tokensByStage[stageId]) this.tokensByStage[stageId] = [];
      this.tokensByStage[stageId].push(token);
    },
    updateTokenPosition(stageId: string, tokenId: string, x: number, y: number) {
      const arr = this.tokensByStage[stageId] || [];
      const t = arr.find((k) => k.id === tokenId);
      if (t) {
        t.positionX = x;
        t.positionY = y;
      }
    },
    updateTokenRotation(stageId: string, tokenId: string, rotation: number) {
      const arr = this.tokensByStage[stageId] || [];
      const t = arr.find((k) => k.id === tokenId);
      if (t) {
        t.rotation = rotation;
      }
    },
    clearStage(stageId: string) {
      this.tokensByStage[stageId] = [];
    },
    removeToken(stageId: string, tokenId: string) {
      const arr = this.tokensByStage[stageId] || [];
      this.tokensByStage[stageId] = arr.filter((t) => t.id !== tokenId);
    },
    select(stageId: string, tokenId: string) {
      this.selected.stageId = stageId;
      this.selected.tokenId = tokenId;
    },
    deselect() {
      this.selected.stageId = null;
      this.selected.tokenId = null;
    },
    setTokenSheet(stageId: string, tokenId: string, sheetData: string | null, publicSheet: PublicSheetDto | null = null) {
      const t = (this.tokensByStage[stageId] || []).find((k) => k.id === tokenId);
      if (!t) return;
      t.sheetData = sheetData;
      t.publicSheet = publicSheet;
    },
    addTokenCondition(stageId: string, tokenId: string, condition: TokenConditionDto) {
      const arr = this.tokensByStage[stageId] || [];
      const t = arr.find((k) => k.id === tokenId);
      if (t) {
        if (!t.conditions) t.conditions = [];
        if (!t.conditions.find((c) => c.id === condition.id)) t.conditions.push(condition);
      }
    },
    removeTokenCondition(stageId: string, tokenId: string, conditionId: string) {
      const arr = this.tokensByStage[stageId] || [];
      const t = arr.find((k) => k.id === tokenId);
      if (t && t.conditions) t.conditions = t.conditions.filter((c) => c.id !== conditionId);
    },
    moveTokenToStage(sourceStageId: string, targetStageId: string, token: TokenDto) {
      this.removeToken(sourceStageId, token.id);
      if (!this.tokensByStage[targetStageId]) this.tokensByStage[targetStageId] = [];
      const existing = this.tokensByStage[targetStageId].find((t) => t.id === token.id);
      if (existing) Object.assign(existing, token);
      else this.tokensByStage[targetStageId].push(token);
    },
    // API actions
    async fetchAllByStage(stageId: string) {
      try {
        const { data } = await api.get(`token/all/stage/${stageId}`);
        this.replaceStageTokens(stageId, data as TokenDto[]);
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;
          if (response?.message) {
            notify.errorNotify(response.message);
            return;
          }
          if (response?.errors) {
            const messages = Object.entries(response.errors)
              .map(([field, msgs]) => `${field}: ${(msgs as string[]).join(', ')}`)
              .join('\n');
            notify.errorNotify(messages);
            return;
          }
          notify.errorNotify(t('errors.http', { status: error.response?.status || '' }));
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify(t('errors.unknown'));
        }
      }
    },
    async fetchAllByCharacter(characterId: string) {
      try {
        const { data } = await api.get(`token/all/character/${characterId}`, { params: campaignParams(characterId) });
        return data as TokenDto[];
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;
          if (response?.message) {
            notify.errorNotify(response.message);
            return;
          }
          if (response?.errors) {
            const messages = Object.entries(response.errors)
              .map(([field, msgs]) => `${field}: ${(msgs as string[]).join(', ')}`)
              .join('\n');
            notify.errorNotify(messages);
            return;
          }
          notify.errorNotify(t('errors.http', { status: error.response?.status || '' }));
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify(t('errors.unknown'));
        }
      }
    },
    async createToken(
      characterId: string,
      stageId: string,
      payload: { positionX: number; positionY: number; rotation: number },
    ) {
      try {
        const { data } = await api.post(`token/${characterId}/${stageId}`, payload);
        await this.fetchAllByStage(stageId);
        notify.doneNotify(data.message ?? t('notify.token.created'));
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;
          if (response?.message) {
            notify.errorNotify(response.message);
            return;
          }
          if (response?.errors) {
            const messages = Object.entries(response.errors)
              .map(([field, msgs]) => `${field}: ${(msgs as string[]).join(', ')}`)
              .join('\n');
            notify.errorNotify(messages);
            return;
          }
        } else {
          notify.errorNotify(t('errors.unknown'));
        }
      }
    },
    /**
     * Saves a token's position. On a refusal or a failure the stage's tokens are reloaded, so
     * the token goes back to where the server (and everyone else) has it; returns false.
     * Saves of a token go one after the other, each with the position it has when it leaves: on a slow
     * connection the steps made meanwhile go in a single one.
     */
    async updateTokenNow(stageId: string, tokenId: string): Promise<boolean> {
      const pending = waiting.get(tokenId);
      if (pending) return pending;
      const current = saving.get(tokenId);
      const save = (current ?? Promise.resolve(true)).then(() => {
        waiting.delete(tokenId);
        saving.set(tokenId, save);
        return this._saveToken(stageId, tokenId);
      });
      if (current) waiting.set(tokenId, save);
      else saving.set(tokenId, save);
      try {
        return await save;
      } finally {
        if (saving.get(tokenId) === save) saving.delete(tokenId);
      }
    },
    async _saveToken(stageId: string, tokenId: string): Promise<boolean> {
      const arr = this.tokensByStage[stageId] || [];
      const t = arr.find((k) => k.id === tokenId);
      if (!t) return true;
      try {
        await api.put('token', {
          id: t.id,
          positionX: t.positionX,
          positionY: t.positionY,
          rotation: t.rotation ?? 0,
        });
        return true;
      } catch (error: unknown) {
        notify.errorNotify(apiErrorMessage(error));
        await this.fetchAllByStage(stageId);
        return false;
      }
    },
    scheduleUpdate(stageId: string, tokenId: string, delay = 800) {
      const key = `${stageId}:${tokenId}`;
      this._pendingUpdates[key] = { stageId, tokenId };
      if (!this._flushTimer) {
        this._flushTimer = setTimeout(() => void this._flushAllPending(), delay);
      }
    },
    async _flushAllPending() {
      const updates = Object.values(this._pendingUpdates);
      this._pendingUpdates = {};
      this._flushTimer = null;
      // updateTokenNow handles its own failures (message + reload).
      await Promise.all(updates.map((u) => this.updateTokenNow(u.stageId, u.tokenId)));
    },
    /** A condition definition changed (admin): tokens carrying it take its new look. */
    refreshConditionDefinition(definition: ConditionDefinitionDto) {
      for (const tokens of Object.values(this.tokensByStage)) {
        for (const tk of tokens) {
          for (const c of tk.conditions ?? []) {
            if (c.conditionDefinitionId === definition.id) c.conditionDefinition = { ...definition };
          }
        }
      }
    },
    async addConditionToToken(
      stageId: string,
      tokenId: string,
      conditionDefinitionId: string,
      source?: string,
      duration?: number,
    ) {
      try {
        const { data } = await api.post(`token/${tokenId}/conditions`, {
          conditionDefinitionId,
          source,
          duration,
        });
        this.addTokenCondition(stageId, tokenId, data as TokenConditionDto);
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('errors.generic'));
        }
      }
    },
    async removeConditionFromToken(stageId: string, tokenId: string, conditionId: string) {
      try {
        await api.delete(`token/${tokenId}/conditions/${conditionId}`);
        this.removeTokenCondition(stageId, tokenId, conditionId);
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('errors.generic'));
        }
      }
    },
    async deleteToken(stageId: string, tokenId: string) {
      try {
        const { data } = await api.delete(`token/${tokenId}`);
        this.removeToken(stageId, tokenId);
        if (this.selected.tokenId === tokenId) this.deselect();
        notify.doneNotify(data.message ?? t('notify.token.deleted'));
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;
          if (response?.message) {
            notify.errorNotify(response.message);
            return;
          }
          if (response?.errors) {
            const messages = Object.entries(response.errors)
              .map(([field, msgs]) => `${field}: ${(msgs as string[]).join(', ')}`)
              .join('\n');
            notify.errorNotify(messages);
            return;
          }
        } else {
          notify.errorNotify(t('errors.unknown'));
        }
      }
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(TokenStore, import.meta.hot));
}
