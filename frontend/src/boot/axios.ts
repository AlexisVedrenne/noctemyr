import { boot } from 'quasar/wrappers';
import axios, { type AxiosInstance } from 'axios';
import dark from 'src/plugin/dark';
import session from 'src/plugin/localStorage';
import notify from 'src/plugin/notify';

declare module 'vue' {
  interface ComponentCustomProperties {
    $axios: AxiosInstance;
    $api: AxiosInstance;
  }
}

const api = axios.create({
  baseURL: process.env.API_BASE_URL!,
  timeout: 15000,
});

// === Intercepteur de requête ===
api.interceptors.request.use(
  (config) => {
    const s = session.getSession();
    if (s?.accessToken) {
      config.headers.Authorization = `Bearer ${s.accessToken}`;
    }
    // Attach a stable client id for realtime origin tracking
    try {
      const key = 'noctaris-client-id';
      let cid = localStorage.getItem(key);
      if (!cid) {
        // Prefer crypto UUID, fallback to timestamp-rand
        cid =
          globalThis.crypto?.randomUUID?.() ??
          `cid-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        localStorage.setItem(key, cid);
      }
      config.headers['X-Client-Id'] = cid;
    } catch (e) {
      console.error(e);
    }
    return config;
  },
  (error) => Promise.reject(new Error(error.message)),
);

// === Intercepteur de réponse ===
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url ?? '';

    // Supprime la session uniquement si c’est une 401 venant du token
    if (status === 401 && url.includes('/auth/token')) {
      notify.warningNotify('[API] Session expirée ou invalide');
      session.destroySession?.();
    }

    // Convertit toujours l’erreur en instance Error
    const err = error instanceof Error ? error : new Error(error?.message || 'Erreur API inconnue');

    return Promise.reject(err);
  },
);

dark.enable();

export default boot(({ app }) => {
  app.config.globalProperties.$axios = axios;
  app.config.globalProperties.$api = api;
});

export { api };
