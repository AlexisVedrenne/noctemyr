import { defineStore, acceptHMRUpdate } from 'pinia';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import axios from 'axios';
import type {
  AdminUserDto,
  AdminUpdateUserDto,
  AdminInvitationDto,
  CreateInvitationDto,
  InstanceSettingsDto,
  InvitationCreatedDto,
} from 'src/interfaces/api/admin/adminDto';
import type { InstanceStorageDto } from 'src/interfaces/api/storage/storageDto';

const baseUrl = 'admin';

export const AdminStore = defineStore('admin', {
  state: () => ({
    users: [] as AdminUserDto[],
    invitations: [] as AdminInvitationDto[],
    loading: false,
    settings: null as InstanceSettingsDto | null,
  }),

  actions: {
    /** Settings of the instance. Both throw on failure: the panel shows the message. */
    async fetchSettings() {
      this.settings = (await api.get<InstanceSettingsDto>(`${baseUrl}/settings`)).data;
    },
    async updateSettings(dto: Partial<Omit<InstanceSettingsDto, 'mailConfigured'>>) {
      this.settings = (await api.put<InstanceSettingsDto>(`${baseUrl}/settings`, dto)).data;
    },
    /** Space of the whole instance. Throws on failure. */
    async fetchStorage() {
      return (await api.get<InstanceStorageDto>(`${baseUrl}/storage`)).data;
    },

    async fetchUsers() {
      this.loading = true;
      try {
        const { data } = await api.get(`${baseUrl}/users`);
        this.users = data as AdminUserDto[];
        return true;
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('notify.admin.loadUsersError'));
        }
        return false;
      } finally {
        this.loading = false;
      }
    },

    /** Throws on failure: the caller shows the message (the edit dialog keeps what was typed). */
    async updateUser(id: string, dto: AdminUpdateUserDto) {
      const { data } = await api.put(`${baseUrl}/users/${id}`, dto);
      const idx = this.users.findIndex((u) => u.id === id);
      if (idx !== -1) this.users[idx] = data as AdminUserDto;
      notify.doneNotify(t('notify.admin.userUpdated'));
      return data as AdminUserDto;
    },

    /** MB, 0 = no limit, null = the instance's limit. Throws on failure, like updateUser. */
    async setStorageLimit(id: string, limitMb: number | null) {
      const { data } = await api.put<AdminUserDto>(`${baseUrl}/users/${id}/storage`, { limitMb });
      this.users = this.users.map((u) => (u.id === id ? data : u));
    },

    async deleteUser(id: string) {
      try {
        await api.delete(`${baseUrl}/users/${id}`);
        this.users = this.users.filter((u) => u.id !== id);
        notify.doneNotify(t('notify.admin.userDeleted'));
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('notify.admin.deleteError'));
        }
      }
    },

    async fetchInvitations() {
      this.loading = true;
      try {
        const { data } = await api.get(`${baseUrl}/invitations`);
        this.invitations = data as AdminInvitationDto[];
        return true;
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('notify.admin.loadInvitationsError'));
        }
        return false;
      } finally {
        this.loading = false;
      }
    },

    /** Throws on failure: the creation dialog shows the message and keeps the form. */
    async createInvitation(dto: CreateInvitationDto) {
      const { data } = await api.post('auth/invitation', dto);
      return data as InvitationCreatedDto;
    },

    async revokeInvitation(id: string) {
      try {
        await api.delete(`${baseUrl}/invitations/${id}`);
        this.invitations = this.invitations.filter((i) => i.id !== id);
        notify.doneNotify(t('notify.admin.invitationRevoked'));
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('notify.admin.revokeError'));
        }
      }
    },

    async sendPasswordReset(id: string) {
      try {
        await api.post(`${baseUrl}/users/${id}/send-reset`);
        notify.doneNotify(t('notify.admin.resetEmailSent'));
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('notify.admin.sendEmailError'));
        }
      }
    },

    async extendInvitation(id: string) {
      try {
        const { data } = await api.put(`${baseUrl}/invitations/${id}/extend`);
        const updated = data as AdminInvitationDto;
        const idx = this.invitations.findIndex((i) => i.id === id);
        if (idx !== -1) this.invitations[idx] = updated;
        notify.doneNotify(t('notify.admin.invitationExtended'));
        return updated;
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('notify.admin.extendError'));
        }
      }
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(AdminStore, import.meta.hot));
}
