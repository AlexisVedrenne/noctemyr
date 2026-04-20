<template>
  <q-layout view="lhh LpR lff" class="layout-noctaris">
    <div class="bg-fracture"></div>

    <q-drawer
      v-model="drawerOpen"
      :mini="isMini"
      :width="240"
      :mini-width="64"
      class="sidebar"
      persistent
      bordered
    >
      <!-- Logo + toggle -->
      <div class="sidebar-header" @click="toggleMini" role="button" aria-label="Réduire/étendre la barre latérale">
        <LogoView imageSize="1.8rem" textSize="1rem" :noText="isMini" />
        <q-icon v-if="!isMini" name="mdi-chevron-left" class="sidebar-toggle-icon" />
      </div>

      <q-separator class="sidebar-sep" />

      <!-- Navigation principale -->
      <q-list padding class="sidebar-nav">
        <q-item
          v-for="item in navItems"
          :key="item.name"
          clickable
          v-ripple
          class="sidebar-item"
          :class="{ 'sidebar-item--active': isActive(item.name) }"
          @click="go(item.name)"
          :aria-label="item.label"
        >
          <q-item-section avatar>
            <q-icon :name="item.icon" size="22px" />
          </q-item-section>
          <q-item-section>{{ item.label }}</q-item-section>
          <q-tooltip v-if="isMini" anchor="center right" self="center left" :offset="[10, 0]">
            {{ item.label }}
          </q-tooltip>
        </q-item>
      </q-list>

      <!-- Section Administration (SuperAdmin uniquement) -->
      <template v-if="isSuperAdmin">
        <q-separator class="sidebar-sep" />
        <div v-show="!isMini" class="sidebar-section-label">Administration</div>
        <q-list padding class="sidebar-nav">
          <q-item
            v-for="item in adminItems"
            :key="item.name"
            clickable
            v-ripple
            class="sidebar-item"
            :class="{ 'sidebar-item--active': isActive(item.name) }"
            @click="go(item.name)"
            :aria-label="item.label"
          >
            <q-item-section avatar>
              <q-icon :name="item.icon" size="22px" />
            </q-item-section>
            <q-item-section>{{ item.label }}</q-item-section>
            <q-tooltip v-if="isMini" anchor="center right" self="center left" :offset="[10, 0]">
              {{ item.label }}
            </q-tooltip>
          </q-item>
        </q-list>
      </template>

      <!-- Spacer -->
      <div class="sidebar-spacer" />

      <!-- Bas : profil + déconnexion -->
      <div class="sidebar-bottom">
        <q-separator class="sidebar-sep" />

        <q-item
          clickable
          v-ripple
          class="sidebar-item sidebar-item--profile"
          @click="openProfile"
          aria-label="Profil"
        >
          <q-item-section avatar>
            <q-avatar size="28px" class="user-avatar">{{ userInitials }}</q-avatar>
          </q-item-section>
          <q-item-section>
            <div class="sidebar-user-name">{{ userName }}</div>
            <div class="sidebar-user-role">{{ userRole }}</div>
          </q-item-section>
          <q-tooltip v-if="isMini" anchor="center right" self="center left" :offset="[10, 0]">
            {{ userName }}
          </q-tooltip>
        </q-item>

        <q-item
          clickable
          v-ripple
          class="sidebar-item sidebar-item--danger"
          @click="doLogout"
          aria-label="Déconnexion"
        >
          <q-item-section avatar>
            <q-icon name="mdi-logout" size="20px" />
          </q-item-section>
          <q-item-section>Déconnexion</q-item-section>
          <q-tooltip v-if="isMini" anchor="center right" self="center left" :offset="[10, 0]">
            Déconnexion
          </q-tooltip>
        </q-item>
      </div>
    </q-drawer>

    <!-- Contenu principal -->
    <q-page-container class="main-content">
      <transition name="fade-slide" mode="out-in">
        <router-view />
      </transition>
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useQuasar } from 'quasar';
import LogoView from 'src/components/graphic/LogoView.vue';
import ProfileDialog from 'src/components/form/user/ProfileDialog.vue';
import { AuthStore } from 'src/stores/auth';
import session from 'src/plugin/localStorage';

const router = useRouter();
const route = useRoute();
const $q = useQuasar();
const authStore = AuthStore();

// --- Sidebar state ---
const drawerOpen = ref(true);
const isMini = ref(localStorage.getItem('sidebar-mini') === 'true');

function toggleMini() {
  isMini.value = !isMini.value;
  localStorage.setItem('sidebar-mini', String(isMini.value));
}

// --- User info ---
const user = computed(() => session.getUser());

const userInitials = computed(() => {
  const u = user.value;
  if (!u) return '?';
  const first = u.firstName?.[0] ?? '';
  const last = u.lastName?.[0] ?? '';
  return (first + last).toUpperCase() || u.pseudo?.[0]?.toUpperCase() || '?';
});

const userName = computed(() => user.value?.pseudo ?? 'Utilisateur');

const userRole = computed(() => {
  const roles = user.value?.roles;
  if (!roles?.length) return '';
  return roles[0]?.name ?? '';
});

const isSuperAdmin = computed(() =>
  user.value?.roles?.some((r) => r.name === 'SuperAdmin') ?? false,
);

// --- Navigation ---
const navItems = [
  { name: 'home', label: 'Accueil', icon: 'mdi-home' },
  { name: 'world', label: 'Univers', icon: 'mdi-earth' },
  { name: 'campaign', label: 'Campagnes', icon: 'mdi-map' },
  { name: 'character', label: 'Personnages', icon: 'mdi-account-group' },
];

const adminItems = [
  { name: 'admin', label: 'Utilisateurs & Invitations', icon: 'mdi-shield-account' },
  { name: 'characterTypes', label: 'Types de perso', icon: 'mdi-tag-multiple' },
];

function isActive(name: string): boolean {
  return route.name === name;
}

async function go(name: string) {
  await router.push({ name });
}

// --- Actions ---
function openProfile() {
  $q.dialog({ component: ProfileDialog });
}

function doLogout() {
  authStore.logout();
  void router.push({ name: 'login' });
}
</script>
