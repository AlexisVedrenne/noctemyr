import { defineStore, acceptHMRUpdate } from 'pinia';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';
import axios from 'axios';
import type { MediaFileDto } from 'src/interfaces/api/media/MediaFileDto';

const baseUrl = 'media';

export const MediaStore = defineStore('media', {
  state: () => ({}),

  getters: {},

  actions: {
    async fetchAllFolder(entityType: string, entityId: string) {
      try {
        const { data } = await api.get(`${baseUrl}/folder/${entityType}/${entityId}`);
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
        } else if (error instanceof Error) {
          // Autre erreur (Zod par ex.)
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
      }
    },
    async renameFolder(folder: object) {
      try {
        const { data } = await api.post(`${baseUrl}/folder/rename`, folder);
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
        } else if (error instanceof Error) {
          // Autre erreur (Zod par ex.)
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
      }
    },
    async deleteFolder(id: string | null) {
      try {
        const { data } = await api.delete(`${baseUrl}/folder/${id}`);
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
        } else if (error instanceof Error) {
          // Autre erreur (Zod par ex.)
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
      }
    },
    async createFolder(folder: object | null) {
      try {
        const { data } = await api.post(`${baseUrl}/folder`, folder);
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
        } else if (error instanceof Error) {
          // Autre erreur (Zod par ex.)
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
      }
    },
    async deleteFile(id: string) {
      try {
        const { data } = await api.delete(`${baseUrl}/file/${id}`);
        notify.doneNotify(data.message ?? 'Fichier supprimé');
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;
          if (response?.message) {
            notify.errorNotify(response.message);
            return;
          }
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
      }
    },
    async upload(form: FormData) {
      try {
        const { data } = await api.post(`${baseUrl}/upload`, form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        notify.doneNotify(data.message ?? 'Fichier uploadé');
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;
          if (response?.message) {
            notify.errorNotify(response.message);
            return;
          }
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
      }
    },
    async uploadSingleFile(form: FormData) {
      try {
        const { data } = await api.post(`${baseUrl}/upload/file`, form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        notify.doneNotify(data.message ?? 'Fichier uploadé');
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;
          if (response?.message) {
            notify.errorNotify(response.message);
            return;
          }
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
      }
    },
    async toggleResource(id: string, isResource: boolean): Promise<void> {
      try {
        await api.put(`${baseUrl}/file/${id}/resource`, isResource, {
          headers: { 'Content-Type': 'application/json' },
        });
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;
          if (response?.message) { notify.errorNotify(response.message); return; }
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
      }
    },
    async fetchResources(mimeType?: string): Promise<MediaFileDto[] | undefined> {
      try {
        const params = mimeType ? { mimeType } : {};
        const { data } = await api.get(`${baseUrl}/resources`, { params });
        return data;
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;
          if (response?.message) { notify.errorNotify(response.message); return; }
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
      }
    },
    async uploadLinkedFile(file: File, entityId: string, entityType: string): Promise<{ id: string } | undefined> {
      try {
        const form = new FormData();
        form.append('file', file);
        form.append('entityId', entityId);
        form.append('entityType', entityType);
        const { data } = await api.post(`${baseUrl}/upload/file`, form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        return data as { id: string };
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;
          if (response?.message) {
            notify.errorNotify(response.message);
            return undefined;
          }
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
        return undefined;
      }
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(MediaStore, import.meta.hot));
}
