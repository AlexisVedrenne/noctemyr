import { APP_NAME } from 'src/config/appName';
import { defineRouter } from '#q-app';
import { createRouter, createWebHashHistory } from 'vue-router';
import routes from './routes';
import session from 'src/plugin/localStorage';
import { t } from 'src/plugin/i18n';

/*
 * If not building with SSR mode, you can
 * directly export the Router instantiation;
 *
 * The function below can be async too; either use
 * async/await or return a Promise which resolves
 * with the Router instance.
 */

export default defineRouter(function (/* { store, ssrContext } */) {
  const Router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,

    // Addresses after "#": the server never sees them, and any host serves the app without rewriting.
    history: createWebHashHistory(import.meta.env.BASE_URL),
  });

  Router.beforeEach((to, from, next) => {
    const localSession = session.getSession();
    // Links from emails (sign-up, password reset): reachable signed in or not.
    if (to.meta.public) return next();
    if (!to.meta.login && localSession) {
      return next({ name: 'home' });
    } else if (to.meta.login && !localSession) {
      return next({ name: 'login', query: { redirect: to.fullPath } });
    } else if (to.meta.isAdmin) {
      // Same rule as the server: SuperAdmin = all of /admin, Admin = condition definitions only.
      const roles = localSession?.user.roles?.map((r) => r.name) ?? [];
      if (roles.includes('SuperAdmin')) return next();
      if (roles.includes('Admin')) {
        return to.name === 'admin' && to.query.tab === 'conditions'
          ? next()
          : next({ name: 'admin', query: { tab: 'conditions' } });
      }
      return next({ name: 'home' });
    } else {
      return next();
    }
  });

  // Tab title per page: several tabs and the browser history stay readable.
  Router.afterEach((to) => {
    const key = `layout.titles.${String(to.name ?? '')}`;
    const label = to.name ? t(key) : '';
    document.title = label && label !== key ? `${label} · ${APP_NAME}` : APP_NAME;
  });

  return Router;
});
