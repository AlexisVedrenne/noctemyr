import { defineStore, acceptHMRUpdate } from 'pinia';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';
import axios from 'axios';
import type { AdminUserDto, AdminUpdateUserDto, AdminInvitationDto } from 'src/interfaces/api/admin/adminDto';

const baseUrl = 'admin';

export const AdminStore = defineStore('admin', {
  state: () => ({
    users: [] as AdminUserDto[],
    invitations: [] as AdminInvitationDto[],
    loading: false,
  }),

  actions: {
    async fetchUsers() {
      this.loading = true;
      try {
        const { data } = await api.get(`${baseUrl}/users`);
        this.users = data as AdminUserDto[];
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? 'Erreur chargement utilisateurs');
        }
      } finally {
        this.loading = false;
      }
    },

    async updateUser(id: string, dto: AdminUpdateUserDto) {
      try {
        const { data } = await api.put(`${baseUrl}/users/${id}`, dto);
        const idx = this.users.findIndex((u) => u.id === id);
        if (idx !== -1) this.users[idx] = data as AdminUserDto;
        notify.doneNotify('Utilisateur mis à jour.');
        return data as AdminUserDto;
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? 'Erreur mise à jour');
        }
      }
    },

    async deleteUser(id: string) {
      try {
        await api.delete(`${baseUrl}/users/${id}`);
        this.users = this.users.filter((u) => u.id !== id);
        notify.doneNotify('Utilisateur supprimé.');
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? 'Erreur suppression');
        }
      }
    },

    async fetchInvitations() {
      this.loading = true;
      try {
        const { data } = await api.get(`${baseUrl}/invitations`);
        this.invitations = data as AdminInvitationDto[];
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? 'Erreur chargement invitations');
        }
      } finally {
        this.loading = false;
      }
    },

    async revokeInvitation(id: string) {
      try {
        await api.delete(`${baseUrl}/invitations/${id}`);
        this.invitations = this.invitations.filter((i) => i.id !== id);
        notify.doneNotify('Invitation révoquée.');
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? 'Erreur révocation');
        }
      }
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(AdminStore, import.meta.hot));
}
