import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  // --- Connexion : la porte « Le Seuil » (pas de rail) ---
  {
    path: '/',
    component: () => import('src/layouts/SeuilLayout.vue'),
    children: [
      { path: '', name: 'login', component: () => import('src/pages/login/IndexPage.vue') },
      {
        // Licence, source code and credits: reachable signed in or not.
        path: 'about',
        name: 'about',
        meta: { public: true },
        component: () => import('src/pages/AboutPage.vue'),
      },
      {
        // Demo instance: a table without an account (elsewhere, the page sends back to the sign-in page).
        path: 'demo',
        name: 'demo',
        meta: { public: true },
        component: () => import('src/pages/demo/DemoPage.vue'),
      },
      {
        path: 'reset-password',
        name: 'resetPassword',
        meta: { public: true },
        component: () => import('src/pages/auth/ResetPasswordPage.vue'),
      },
      {
        // Open registration: ask for a sign-up link by mail.
        path: 'signup',
        name: 'signup',
        meta: { public: true },
        component: () => import('src/pages/auth/SignupPage.vue'),
      },
      {
        path: 'register',
        name: 'register',
        meta: { public: true },
        component: () => import('src/pages/auth/RegisterPage.vue'),
      },
      {
        // First run: create the administrator account of a fresh instance.
        path: 'setup',
        name: 'setup',
        meta: { public: true },
        component: () => import('src/pages/auth/SetupPage.vue'),
      },
    ],
  },

  // --- Invitation campagne ---
  {
    path: '/campaign/join/:token',
    meta: { login: true },
    // A layout is needed: the page is drawn in an AuthShell (QPage), a "Le Seuil" door.
    component: () => import('src/layouts/SeuilLayout.vue'),
    children: [
      { path: '', name: 'joinCampaign', component: () => import('src/pages/campaign/JoinCampaignPage.vue') },
    ],
  },

  // --- App principale (sidebar layout) ---
  {
    path: '/app',
    meta: { login: true },
    component: () => import('src/layouts/MainLayout.vue'),
    children: [
      { path: '', redirect: { name: 'home' } },
      { path: 'home', name: 'home', component: () => import('src/pages/home/IndexPage.vue') },
    ],
  },

  {
    path: '/world',
    meta: { login: true },
    component: () => import('src/layouts/MainLayout.vue'),
    children: [
      { path: '', name: 'world', component: () => import('src/pages/world/IndexPage.vue') },
      {
        path: 'detail/:id',
        name: 'worldDetail',
        component: () => import('src/pages/world/DetailPage.vue'),
      },
    ],
  },

  {
    path: '/campaign',
    meta: { login: true },
    component: () => import('src/layouts/MainLayout.vue'),
    children: [
      { path: '', name: 'campaign', component: () => import('src/pages/campaign/IndexPage.vue') },
    ],
  },

  {
    path: '/character',
    meta: { login: true },
    component: () => import('src/layouts/MainLayout.vue'),
    children: [
      {
        path: '',
        name: 'character',
        component: () => import('src/pages/character/IndexPage.vue'),
      },
    ],
  },

  {
    path: '/admin',
    meta: { login: true, isAdmin: true },
    component: () => import('src/layouts/MainLayout.vue'),
    children: [
      // One page with tabs (?tab=); the old sub-pages open their tab.
      { path: '', name: 'admin', component: () => import('src/pages/admin/IndexPage.vue') },
      { path: 'users', redirect: { name: 'admin' } },
      { path: 'invitations', redirect: { name: 'admin', query: { tab: 'accounts' } } },
      { path: 'conditions', redirect: { name: 'admin', query: { tab: 'conditions' } } },
      { path: 'game-systems', redirect: { name: 'admin', query: { tab: 'systems' } } },
    ],
  },

  // --- Game (plein écran, pas de sidebar) ---
  {
    path: '/game',
    meta: { login: true },
    component: () => import('src/layouts/EmptyLayout.vue'),
    children: [
      {
        path: ':id',
        name: 'gameCampaign',
        component: () => import('src/pages/campaign/GamePage.vue'),
      },
      {
        path: ':id/mobile',
        name: 'gameCampaignMobile',
        component: () => import('src/pages/campaign/GameMobilePage.vue'),
      },
    ],
  },

  {
    path: '/:catchAll(.*)*',
    component: () => import('src/layouts/SeuilLayout.vue'),
    children: [{ path: '', component: () => import('src/pages/ErrorNotFound.vue') }],
  },
];

export default routes;
