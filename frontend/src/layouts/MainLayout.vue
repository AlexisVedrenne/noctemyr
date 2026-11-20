<template>
  <q-layout view="hHh LpR lff" class="layout-noctaris">
    <a href="#main-content" class="skip-link" @click.prevent="focusMain">{{ $t('layout.skipToContent') }}</a>
    <div class="bg-fracture"></div>

    <!-- Header mobile uniquement -->
    <q-header v-if="isMobile" class="mobile-header">
      <q-toolbar>
        <q-btn flat round dense icon="mdi-menu" :aria-label="$t('layout.menu')" :aria-expanded="drawerOpen" @click="drawerOpen = !drawerOpen" />
        <q-toolbar-title class="mobile-header-logo">
          <LogoView imageSize="1.4rem" textSize="0.9rem" :noText="false" />
        </q-toolbar-title>
        <q-btn flat round dense :aria-label="$t('layout.profile')" @click="openProfile">
          <q-avatar size="28px" class="user-avatar">{{ userInitials }}</q-avatar>
        </q-btn>
      </q-toolbar>
    </q-header>

    <q-drawer
      v-model="drawerOpen"
      :mini="!isMobile && isMini"
      :width="240"
      :mini-width="64"
      :breakpoint="1024"
      class="sidebar"
      bordered
    >
      <!-- Logo: a link to the home page, nothing else -->
      <div class="sidebar-header">
        <LogoView imageSize="1.8rem" textSize="1rem" :noText="isMini" />
      </div>

      <q-separator class="sidebar-sep" />

      <nav :aria-label="$t('layout.mainNav')">
        <q-list padding class="sidebar-nav">
          <q-item
            v-for="item in navItems"
            :key="item.name"
            :to="{ name: item.name }"
            clickable
            v-ripple
            class="sidebar-item"
            :class="{ 'sidebar-item--active': isActive(item) }"
            :aria-current="isActive(item) ? 'page' : undefined"
            @click="closeOnMobile"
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

        <!-- Administration: everything for a SuperAdmin, the condition definitions for an Admin -->
        <template v-if="adminItem">
          <q-separator class="sidebar-sep" />
          <div v-show="!isMini" class="sidebar-section-label">{{ $t('layout.administration') }}</div>
          <q-list padding class="sidebar-nav">
            <q-item
              :to="{ name: adminItem.name }"
              clickable
              v-ripple
              class="sidebar-item"
              :class="{ 'sidebar-item--active': isActive(adminItem) }"
                :aria-current="isActive(adminItem) ? 'page' : undefined"
              @click="closeOnMobile"
            >
              <q-item-section avatar>
                <q-icon :name="adminItem.icon" size="22px" />
              </q-item-section>
              <q-item-section>{{ adminItem.label }}</q-item-section>
              <q-tooltip v-if="isMini" anchor="center right" self="center left" :offset="[10, 0]">
                {{ adminItem.label }}
              </q-tooltip>
            </q-item>
          </q-list>
        </template>
      </nav>

      <!-- Spacer -->
      <div class="sidebar-spacer" />

      <!-- Bas : repli, profil, déconnexion -->
      <div class="sidebar-bottom">
        <q-item
          v-if="!isMobile"
          clickable
          v-ripple
          class="sidebar-item sidebar-item--toggle"
          :aria-label="isMini ? $t('layout.expandSidebar') : $t('layout.collapseSidebar')"
          :aria-expanded="!isMini"
          @click="toggleMini"
        >
          <q-item-section avatar>
            <q-icon :name="isMini ? 'mdi-chevron-double-right' : 'mdi-chevron-double-left'" size="20px" />
          </q-item-section>
          <q-item-section>{{ $t('layout.collapseSidebar') }}</q-item-section>
          <q-tooltip v-if="isMini" anchor="center right" self="center left" :offset="[10, 0]">
            {{ $t('layout.expandSidebar') }}
          </q-tooltip>
        </q-item>

        <q-separator class="sidebar-sep" />

        <q-item
          clickable
          v-ripple
          class="sidebar-item sidebar-item--profile"
          @click="openProfile"
          :aria-label="`${$t('layout.profile')} — ${userName}`"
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
          :aria-label="$t('layout.logout')"
        >
          <q-item-section avatar>
            <q-icon name="mdi-logout" size="20px" />
          </q-item-section>
          <q-item-section>{{ $t('layout.logout') }}</q-item-section>
          <q-tooltip v-if="isMini" anchor="center right" self="center left" :offset="[10, 0]">
            {{ $t('layout.logout') }}
          </q-tooltip>
        </q-item>
      </div>
    </q-drawer>

    <!-- Contenu principal -->
    <q-page-container class="main-content">
      <div id="main-content" ref="mainEl" tabindex="-1" class="main-focus-target">
        <router-view v-slot="{ Component }">
          <transition name="fade-slide" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </div>
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter, useRoute } from 'vue-router';
import { useQuasar } from 'quasar';
import { useScreen } from 'src/composables/useScreen';
import LogoView from 'src/components/graphic/LogoView.vue';
import ProfileDialog from 'src/components/form/user/ProfileDialog.vue';
import { AuthStore } from 'src/stores/auth';
import session from 'src/plugin/localStorage';

const i18n = useI18n();
const { t } = i18n;
const router = useRouter();
const route = useRoute();
const $q = useQuasar();
const authStore = AuthStore();

// --- Responsive ---
const { isMobile } = useScreen();

// --- Sidebar state ---
const drawerOpen = ref(!isMobile.value);
const isMini = ref(localStorage.getItem('sidebar-mini') === 'true');

watch(isMobile, (mobile) => {
  if (!mobile) drawerOpen.value = true;
});

function toggleMini() {
  if (isMobile.value) return;
  isMini.value = !isMini.value;
  localStorage.setItem('sidebar-mini', String(isMini.value));
}

function closeOnMobile() {
  if (isMobile.value) drawerOpen.value = false;
}

// --- User info (refreshed after a profile change: the session is not reactive) ---
const user = ref(session.getUser());

const userInitials = computed(() => {
  const u = user.value;
  if (!u) return '?';
  const first = u.firstName?.[0] ?? '';
  const last = u.lastName?.[0] ?? '';
  return (first + last).toUpperCase() || u.pseudo?.[0]?.toUpperCase() || '?';
});

const userName = computed(() => user.value?.pseudo ?? t('layout.defaultUser'));

const roleNames = computed(() => user.value?.roles?.map((r) => r.name ?? '') ?? []);

const userRole = computed(() => {
  const name = roleNames.value[0];
  if (!name) return '';
  return i18n.te(`layout.roles.${name}`) ? t(`layout.roles.${name}`) : name;
});

// --- Navigation ---
type NavItem = { name: string; label: string; icon: string; match: string[] };

const navItems = computed<NavItem[]>(() => [
  { name: 'home', label: t('layout.nav.home'), icon: 'mdi-home', match: ['home'] },
  { name: 'world', label: t('layout.nav.worlds'), icon: 'mdi-earth', match: ['world', 'worldDetail'] },
  { name: 'campaign', label: t('layout.nav.campaigns'), icon: 'mdi-map', match: ['campaign'] },
  { name: 'character', label: t('layout.nav.characters'), icon: 'mdi-account-group', match: ['character'] },
]);

const ADMIN_ROUTES = ['admin', 'adminUsers', 'adminInvitations', 'adminConditions', 'adminCharacterTypes', 'adminGameSystems'];

// Same rule as the router guard and the server.
const adminItem = computed<NavItem | null>(() => {
  if (roleNames.value.includes('SuperAdmin'))
    return { name: 'admin', label: t('layout.administration'), icon: 'mdi-shield-account', match: ADMIN_ROUTES };
  if (roleNames.value.includes('Admin'))
    return { name: 'adminConditions', label: t('layout.conditions'), icon: 'mdi-shield-star', match: ['adminConditions'] };
  return null;
});

/** Active on the item's own page and on the pages under it (a world's detail, the admin sub-pages). */
function isActive(item: NavItem): boolean {
  return item.match.includes(String(route.name ?? ''));
}

// --- Focus: after a navigation the content gets the focus, not the sidebar link ---
const mainEl = ref<HTMLElement | null>(null);

function focusMain() {
  mainEl.value?.focus({ preventScroll: true });
}

watch(() => route.fullPath, async (_to, from) => {
  if (!from) return;
  await nextTick();
  focusMain();
});

// --- Actions ---
function openProfile() {
  closeOnMobile();
  $q.dialog({ component: ProfileDialog }).onOk(() => {
    user.value = session.getUser();
  });
}

function doLogout() {
  authStore.logout();
  void router.push({ name: 'login' });
}
</script>
