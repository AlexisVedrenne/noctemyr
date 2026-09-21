import { defineStore, acceptHMRUpdate } from 'pinia';
import type { CampaignDto } from 'src/interfaces/api/world/campaignDto';
import type { CampaignPlayerDto } from 'src/interfaces/api/world/campaignPlayerDto';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import { api } from 'src/boot/axios';
import axios from 'axios';
import { WorldStore } from './world';

const baseUrl = 'campaign';

export type CampaignRole = 'Owner' | 'GameMaster' | 'Player' | 'Observer';

export const CampaignStore = defineStore('campaign', {
  state: () => ({
    ownedCampaigns: [] as CampaignDto[],
    sharedCampaigns: [] as CampaignDto[],
    currentCampaignId: null as string | null,
    currentCampaign: null as CampaignDto | null,
    currentPlayers: [] as CampaignPlayerDto[],
    myRole: null as CampaignRole | null,
    connectedUserIds: [] as string[],
  }),

  getters: {
    getSharedCampaigns: (state) => state.sharedCampaigns,
    getOwnedCampaigns: (state) => state.ownedCampaigns,
    tokenSnapEnabled: (state): boolean => {
      try {
        const s = state.currentCampaign?.settingsJson;
        if (!s) return true;
        const parsed = JSON.parse(s);
        return parsed?.gameplay?.tokenSnapEnabled !== false;
      } catch { return true; }
    },
  },

  actions: {
    async fetch(id: string) {
      try {
        const { data } = await api.get(`${baseUrl}/${id}`);
        this.currentCampaignId = data?.id ?? id;
        this.currentCampaign = data ?? null;
        return data;
      } catch (error: unknown) {
        // 4️⃣ Gestion des erreurs
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;

          // Si un message simple est renvoyé
          if (response?.message) {
            notify.errorNotify(response.message);
            return;
          }

          // Si on a des erreurs de validation type ModelState
          if (response?.errors) {
            const messages = Object.entries(response.errors)
              .map(([field, msgs]) => `${field}: ${(msgs as string[]).join(', ')}`)
              .join('\n');

            notify.errorNotify(messages);
            return;
          }

          // Si on a juste un statut sans message clair
          notify.errorNotify(t('errors.http', { status: error.response?.status || '' }));
        } else if (error instanceof Error) {
          // Autre erreur (Zod par ex.)
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify(t('errors.unknown'));
        }
      }
    },
    async fetchAll() {
      try {
        const { data } = await api.get(`${baseUrl}/all`);
        this.ownedCampaigns = data.owned;
        this.sharedCampaigns = data.shared;
      } catch (error: unknown) {
        // 4️⃣ Gestion des erreurs
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;

          // Si un message simple est renvoyé
          if (response?.message) {
            notify.errorNotify(response.message);
            return;
          }

          // Si on a des erreurs de validation type ModelState
          if (response?.errors) {
            const messages = Object.entries(response.errors)
              .map(([field, msgs]) => `${field}: ${(msgs as string[]).join(', ')}`)
              .join('\n');

            notify.errorNotify(messages);
            return;
          }

          // Si on a juste un statut sans message clair
          notify.errorNotify(t('errors.http', { status: error.response?.status || '' }));
        } else if (error instanceof Error) {
          // Autre erreur (Zod par ex.)
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify(t('errors.unknown'));
        }
      }
    },
    async createCampaign(campaignDto: CampaignDto) {
      try {
        const { data } = await api.post(`${baseUrl}`, campaignDto);
        await this.fetchAll();
        notify.doneNotify(data.message);
      } catch (error: unknown) {
        // 4️⃣ Gestion des erreurs
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;

          // Si un message simple est renvoyé
          if (response?.message) {
            notify.errorNotify(response.message);
            return;
          }

          // Si on a des erreurs de validation type ModelState
          if (response?.errors) {
            const messages = Object.entries(response.errors)
              .map(([field, msgs]) => `${field}: ${(msgs as string[]).join(', ')}`)
              .join('\n');

            notify.errorNotify(messages);
            return;
          }

          // Si on a juste un statut sans message clair
          notify.errorNotify(t('errors.http', { status: error.response?.status || '' }));
        } else if (error instanceof Error) {
          // Autre erreur (Zod par ex.)
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify(t('errors.unknown'));
        }
      }
    },
    async updateCampign(campaignDto: CampaignDto) {
      try {
        const { data } = await api.put(`${baseUrl}`, campaignDto);
        await this.fetchAll();
        notify.doneNotify(data.message ?? t('notify.campaign.updated'));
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
    async deleteCampaign(id: string) {
      try {
        const { data } = await api.delete(`${baseUrl}/${id}`);
        const worldStore = WorldStore();
        await worldStore.fetchAll();
        await this.fetchAll();
        notify.doneNotify(data.message);
      } catch (error: unknown) {
        // 4️⃣ Gestion des erreurs
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;

          // Si un message simple est renvoyé
          if (response?.message) {
            notify.errorNotify(response.message);
            return;
          }

          // Si on a des erreurs de validation type ModelState
          if (response?.errors) {
            const messages = Object.entries(response.errors)
              .map(([field, msgs]) => `${field}: ${(msgs as string[]).join(', ')}`)
              .join('\n');

            notify.errorNotify(messages);
            return;
          }

          // Si on a juste un statut sans message clair
          notify.errorNotify(t('errors.http', { status: error.response?.status || '' }));
        } else if (error instanceof Error) {
          // Autre erreur (Zod par ex.)
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify(t('errors.unknown'));
        }
      }
    },
    async updateStatus(id: string, status: string) {
      try {
        const { data } = await api.put(`${baseUrl}/${id}/status`, { status });
        if (this.currentCampaign?.id === id) {
          this.currentCampaign = { ...this.currentCampaign, status };
        }
        notify.doneNotify(data.message ?? t('notify.campaign.statusUpdated'));
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;
          if (response?.message) { notify.errorNotify(response.message); return; }
        }
        notify.errorNotify(t('notify.campaign.statusError'));
      }
    },
    async fetchAllPlayerInCampaign() {
      try {
        const { data } = await api.get(`${baseUrl}/player/all/${this.currentCampaignId}`);
        this.currentPlayers = data ?? [];
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('errors.http', { status: error.response?.status || '' }));
        }
      }
    },
    async fetchMyRole(campaignId: string) {
      try {
        const { data } = await api.get(`${baseUrl}/${campaignId}/my-role`);
        this.myRole = (data?.role as CampaignRole) ?? 'Player';
      } catch {
        this.myRole = 'Player';
      }
    },
    async addPlayer(campaignId: string, playerId: string, role: string) {
      try {
        const { data } = await api.post(`${baseUrl}/player`, { idCampaign: campaignId, idPlayer: playerId, role });
        await this.fetchAllPlayerInCampaign();
        notify.doneNotify(data.message ?? t('notify.campaign.playerAdded'));
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('notify.campaign.addPlayerError'));
        }
      }
    },
    async removePlayer(campaignId: string, playerId: string) {
      try {
        const { data } = await api.delete(`${baseUrl}/player`, { data: { idCampaign: campaignId, idPlayer: playerId } });
        await this.fetchAllPlayerInCampaign();
        notify.doneNotify(data.message ?? t('notify.campaign.playerRemoved'));
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('notify.campaign.removePlayerError'));
        }
      }
    },
    async updatePlayerRole(campaignId: string, playerId: string, role: string) {
      try {
        await api.put(`${baseUrl}/player/role`, { idCampaign: campaignId, idPlayer: playerId, role });
        await this.fetchAllPlayerInCampaign();
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('notify.campaign.roleError'));
        }
      }
    },
    async updatePlayerProfile(campaignId: string, playerId: string, color: string | null, pronouns: string | null) {
      try {
        await api.put(`${baseUrl}/player/profile`, { idCampaign: campaignId, idPlayer: playerId, color, pronouns });
        await this.fetchAllPlayerInCampaign();
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('notify.campaign.profileError'));
        }
      }
    },
    async updateSettings(campaignId: string, settings: object) {
      try {
        const { data } = await api.put(`${baseUrl}/${campaignId}/settings`, settings);
        if (this.currentCampaign?.id === campaignId) {
          this.currentCampaign = { ...this.currentCampaign, settingsJson: JSON.stringify(settings) };
        }
        notify.doneNotify(data.message ?? t('notify.campaign.settingsUpdated'));
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('notify.campaign.settingsError'));
        }
      }
    },
    async fetchInviteLink(campaignId: string): Promise<string | null> {
      try {
        const { data } = await api.get(`${baseUrl}/${campaignId}/invite`);
        return (data.token as string | null) ?? null;
      } catch {
        return null;
      }
    },
    async createInviteLink(campaignId: string): Promise<string | null> {
      try {
        const { data } = await api.post(`${baseUrl}/${campaignId}/invite`);
        return data.token as string;
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('notify.campaign.inviteLinkError'));
        }
        return null;
      }
    },
    async joinViaCampaignInvite(token: string): Promise<string | null> {
      try {
        const { data } = await api.post(`${baseUrl}/join/${token}`);
        return data.campaignId as string;
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('notify.campaign.inviteInvalid'));
        }
        return null;
      }
    },
    userConnected(userId: string) {
      if (userId && !this.connectedUserIds.includes(userId))
        this.connectedUserIds.push(userId);
    },
    userDisconnected(userId: string) {
      this.connectedUserIds = this.connectedUserIds.filter((id) => id !== userId);
    },
    clearConnectedUsers() {
      this.connectedUserIds = [];
    },
    setConnectedUsers(userIds: string[]) {
      this.connectedUserIds = [...new Set(userIds)];
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(CampaignStore, import.meta.hot));
}
