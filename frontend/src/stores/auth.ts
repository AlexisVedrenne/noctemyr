import { defineStore, acceptHMRUpdate } from 'pinia';
import { api } from 'src/boot/axios';
import { LoginDtoSchema, type LoginDto } from 'src/interfaces/ui/auth/loginDto';
import { UserDtoSchema, type UserDto } from 'src/interfaces/api/user/userDto';
import session from 'src/plugin/localStorage';
import { initData } from 'src/composables/useInitData';

import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import axios from 'axios';

const baseUrl = 'auth';
const userUrl = 'user';

export const AuthStore = defineStore('auth', {
  state: () => ({}),

  getters: {},

  actions: {
    async login(login: LoginDto, isRememberMe: boolean) {
      try {
        if (isRememberMe) {
          session.setSouvenir(login.pseudo);
        }
        const parsed = LoginDtoSchema.parse(login);
        const { data } = await api.post(`${baseUrl}/login`, parsed);

        const user: UserDto = UserDtoSchema.parse(data.user);
        session.setSession({
          accessToken: data.token,
          user,
        });
        await initData();
        notify.doneNotify(data.message ?? t('notify.auth.loginSuccess'));
        return user.id;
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
    logout() {
      try {
        session.destroySession();
        notify.warningNotify(t('notify.auth.loggedOut'));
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
    async getProfile() {
      const { data } = await api.get(`${userUrl}/profile`);
      return data as UserDto;
    },
    async updateProfile(dto: { pseudo: string; firstName: string; lastName: string }) {
      const { data } = await api.put(`${userUrl}/profile`, dto);
      const s = session.getSession();
      if (s) {
        s.user.pseudo = dto.pseudo;
        s.user.firstName = dto.firstName;
        s.user.lastName = dto.lastName;
        session.setSession(s);
      }
      notify.doneNotify(data.message ?? t('notify.auth.profileUpdated'));
    },
    async changePassword(dto: { currentPassword: string; newPassword: string }) {
      const { data } = await api.put(`${userUrl}/password`, dto);
      notify.doneNotify(data.message ?? t('notify.auth.passwordChanged'));
    },
    async verifyToken() {
      try {
        const { data } = await api.post(`${baseUrl}/token`);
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
        } else if (error instanceof Error) {
          // Autre erreur (Zod par ex.)
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify(t('errors.unknown'));
        }
      }
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(AuthStore, import.meta.hot));
}
