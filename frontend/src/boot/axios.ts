import { boot } from 'quasar/wrappers';
import axios, { type AxiosInstance } from 'axios';
import dark from 'src/plugin/dark';
import session from 'src/plugin/localStorage';
import notify from 'src/plugin/notify';
import clientId from 'src/plugin/clientId';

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

// === Intercepteur de requete ===
api.interceptors.request.use(
  (config) => {
    const s = session.getSession();
    if (s?.accessToken) {
      config.headers.Authorization = `Bearer ${s.accessToken}`;
    }
    config.headers['X-Client-Id'] = clientId;
    return config;
  },
  (error) => Promise.reject(new Error(error.message)),
);

dark.enable();

export default boot(({ app, router }) => {
  // === Intercepteur de reponse ===
  api.interceptors.response.use(
    (response) => response,
    (error) => {
      const status = error.response?.status;

      if (status === 401) {
        notify.warningNotify('[API] Session expirée ou invalide');
        session.destroySession?.();
        void router.push({ name: 'login' });
      }

      const err =
        error instanceof Error ? error : new Error(error?.message || 'Erreur API inconnue');
      return Promise.reject(err);
    },
  );

  app.config.globalProperties.$axios = axios;
  app.config.globalProperties.$api = api;
});

export { api };
