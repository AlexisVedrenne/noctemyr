import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('layouts/EmptyLayout.vue'),
    children: [
      { path: '', name: 'login', component: () => import('src/pages/login/IndexPage.vue') },
      { path: 'reset-password', name: 'resetPassword', component: () => import('src/pages/auth/ResetPasswordPage.vue') },
      { path: 'register', name: 'register', component: () => import('src/pages/auth/RegisterPage.vue') },
    ],
  },

  {
    path: '/',
    meta: { login: true },
    component: () => import('layouts/MainLayout.vue'),
    children: [{ path: '', name: 'home', component: () => import('src/pages/home/IndexPage.vue') }],
  },

  {
    path: '/world',
    meta: { login: true },
    component: () => import('layouts/MainLayout.vue'),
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
    component: () => import('layouts/MainLayout.vue'),
    children: [
      { path: '', name: 'campaign', component: () => import('src/pages/campaign/IndexPage.vue') },
    ],
  },
  {
    path: '/game',
    meta: { login: true },
    component: () => import('layouts/EmptyLayout.vue'),
    children: [
      {
        path: ':id',
        name: 'gameCampaign',
        component: () => import('src/pages/campaign/GamePage.vue'),
      },
    ],
  },

  // Always leave this as last one,
  // but you can also remove it
  {
    path: '/:catchAll(.*)*',
    component: () => import('pages/ErrorNotFound.vue'),
  },
];

export default routes;
