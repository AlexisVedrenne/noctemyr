import { defineStore, acceptHMRUpdate } from 'pinia';
import type { CombatSessionDto } from 'src/interfaces/api/combat/combatSessionDto';
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto';
import type { AddCombatParticipantDto } from 'src/interfaces/api/combat/addCombatParticipantDto';
import type { UpdateCombatParticipantDto } from 'src/interfaces/api/combat/updateCombatParticipantDto';
import type { JoinCombatDto, JoinCombatResultDto, InitiativeRollDto } from 'src/interfaces/api/combat/joinCombatDto';
import type { ApplyCombatHpDto } from 'src/interfaces/api/combat/applyCombatHpDto';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import { api } from 'src/boot/axios';
import axios from 'axios';

export const CombatStore = defineStore('combat', {
  state: () => ({
    session: null as CombatSessionDto | null,
    loading: false,
    targetParticipantId: null as string | null,
  }),

  getters: {
    orderedParticipants: (state): CombatParticipantDto[] => {
      if (!state.session) return [];
      return [...state.session.participants].sort((a, b) => a.order - b.order);
    },
    activeParticipant(): CombatParticipantDto | null {
      if (!this.session) return null;
      const ordered = this.orderedParticipants;
      return ordered[this.session.currentTurnIndex] ?? null;
    },
    hasActiveSession: (state): boolean =>
      state.session !== null && state.session.status === 'Active',
  },

  actions: {
    async fetchActive(campaignId: string) {
      this.loading = true;
      try {
        const { data, status } = await api.get(`campaign/${campaignId}/combat`, {
          validateStatus: (s) => s < 500,
        });
        if (status === 204 || !data) {
          this.session = null;
        } else {
          this.session = data as CombatSessionDto;
        }
      } catch (error: unknown) {
        handleApiError(error);
      } finally {
        this.loading = false;
      }
    },

    async startSession(campaignId: string, mapStageId?: string) {
      this.loading = true;
      try {
        const body: { mapStageId?: string } = {};
        if (mapStageId) body.mapStageId = mapStageId;
        const { data } = await api.post(`campaign/${campaignId}/combat`, body);
        this.session = data as CombatSessionDto;
      } catch (error: unknown) {
        handleApiError(error);
      } finally {
        this.loading = false;
      }
    },

    async endSession(campaignId: string, sessionId: string) {
      this.loading = true;
      try {
        await api.delete(`campaign/${campaignId}/combat/${sessionId}`);
        this.session = null;
      } catch (error: unknown) {
        handleApiError(error);
      } finally {
        this.loading = false;
      }
    },

    async addParticipant(campaignId: string, sessionId: string, dto: AddCombatParticipantDto) {
      try {
        const { data } = await api.post(
          `campaign/${campaignId}/combat/${sessionId}/participants`,
          dto,
        );
        this.upsertParticipant(data as CombatParticipantDto);
      } catch (error: unknown) {
        handleApiError(error);
      }
    },

    async updateParticipant(
      campaignId: string,
      sessionId: string,
      participantId: string,
      dto: UpdateCombatParticipantDto,
    ) {
      try {
        const { data } = await api.put(
          `campaign/${campaignId}/combat/${sessionId}/participants/${participantId}`,
          dto,
        );
        this.upsertParticipant(data as CombatParticipantDto);
      } catch (error: unknown) {
        handleApiError(error);
      }
    },

    async removeParticipant(campaignId: string, sessionId: string, participantId: string) {
      try {
        await api.delete(
          `campaign/${campaignId}/combat/${sessionId}/participants/${participantId}`,
        );
        this.removeParticipantById(participantId);
      } catch (error: unknown) {
        handleApiError(error);
      }
    },

    /**
     * A token enters the fight; the server rolls its initiative and logs it to the chat. A refusal or
     * a failure is thrown (the dialog shows it). Returns the roll.
     */
    async joinWithToken(campaignId: string, sessionId: string, dto: JoinCombatDto): Promise<InitiativeRollDto> {
      const { data } = await api.post<JoinCombatResultDto>(
        `campaign/${campaignId}/combat/${sessionId}/join`,
        dto,
      );
      this.session = data.session;
      return data.roll;
    },

    /** GM: new turn order (initiative untouched). Applied locally first, the server answer wins. */
    async reorderParticipants(campaignId: string, sessionId: string, participantIds: string[]) {
      if (!this.session) return;
      const current = this.activeParticipant;
      participantIds.forEach((id, i) => {
        const p = this.session!.participants.find((x) => x.id === id);
        if (p) p.order = i;
      });
      if (current) this.session.currentTurnIndex = participantIds.indexOf(current.id);
      try {
        const { data } = await api.put(
          `campaign/${campaignId}/combat/${sessionId}/participants/order`,
          { participantIds },
        );
        this.session = data as CombatSessionDto;
      } catch (error: unknown) {
        handleApiError(error);
        await this.fetchActive(campaignId);
      }
    },

    /** Damage / heal (GM: anyone, player: own characters). The server writes sheets and the chat log. */
    async applyHp(campaignId: string, sessionId: string, dto: ApplyCombatHpDto): Promise<boolean> {
      try {
        const { data } = await api.post(`campaign/${campaignId}/combat/${sessionId}/hp`, dto);
        this.session = data as CombatSessionDto;
        return true;
      } catch (error: unknown) {
        handleApiError(error);
        return false;
      }
    },

    async advanceTurn(campaignId: string, sessionId: string) {
      try {
        const { data } = await api.post(`campaign/${campaignId}/combat/${sessionId}/next-turn`);
        this.session = data as CombatSessionDto;
      } catch (error: unknown) {
        handleApiError(error);
      }
    },

    setTarget(participantId: string | null) {
      this.targetParticipantId = participantId;
    },

    reset() {
      this.session = null;
      this.loading = false;
      this.targetParticipantId = null;
    },

    // Local state helpers used by realtime composable
    setSession(session: CombatSessionDto | null) {
      this.session = session;
    },

    upsertParticipant(participant: CombatParticipantDto) {
      if (!this.session) return;
      const idx = this.session.participants.findIndex((p) => p.id === participant.id);
      if (idx !== -1) {
        this.session.participants[idx] = participant;
      } else {
        this.session.participants.push(participant);
      }
    },

    /** Same rule as the server (CombatService.RemoveParticipantAsync): orders 0..n-1, the turn stays put. */
    removeParticipantById(participantId: string) {
      const s = this.session;
      if (!s) return;
      const ordered = [...s.participants].sort((a, b) => a.order - b.order);
      const removedIndex = ordered.findIndex((p) => p.id === participantId);
      if (removedIndex === -1) return;
      ordered.splice(removedIndex, 1);
      ordered.forEach((p, i) => { p.order = i; });
      if (ordered.length === 0) s.currentTurnIndex = 0;
      else if (removedIndex < s.currentTurnIndex) s.currentTurnIndex--;
      else if (s.currentTurnIndex >= ordered.length) {
        s.currentTurnIndex = 0;
        s.roundNumber++;
      }
      s.participants = ordered;
    },
  },
});

function handleApiError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const response = error.response?.data;
    if (response?.message) {
      notify.errorNotify(response.message);
      return;
    }
    notify.errorNotify(t('errors.http', { status: error.response?.status || '' }));
  } else if (error instanceof Error) {
    notify.errorNotify(error.message);
  } else {
    notify.errorNotify(t('errors.unknown'));
  }
}

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(CombatStore, import.meta.hot));
}
