<template>
  <q-layout view="hHh LpR lFf" class="layout-noctaris">
    <a href="#main-content" class="skip-link" @click.prevent="focusMain">{{ $t('layout.skipToContent') }}</a>
    <div class="bg-fracture"></div>

    <!-- Rail (desktop) : icônes, nom au survol, profil et déconnexion en bas -->
    <q-drawer v-if="!isMobile" :model-value="true" :width="80" :breakpoint="0" class="rail" behavior="desktop">
      <div class="rail-inner">
        <router-link :to="{ name: 'home' }" class="rail-logo" :aria-label="`Noctaris — ${$t('layout.nav.home')}`">
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="18" fill="#0250CC" stroke="#FDC800" stroke-width="2" />
            <path d="M24 9a11 11 0 1 0 7 19A9 9 0 0 1 24 9z" fill="#FDC800" />
            <path d="M13 13l1 2.2 2.4.3-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.3z" fill="#FFFFFF" />
          </svg>
        </router-link>

        <nav class="rail-nav" :aria-label="$t('layout.mainNav')">
          <router-link v-for="item in allItems" :key="item.name" :to="{ name: item.name }" custom v-slot="{ href, navigate }">
            <a
              :href="href"
              class="rail-item"
              :class="{ 'rail-item--admin': item === adminItem }"
              :aria-current="isActive(item) ? 'page' : undefined"
              :aria-label="item.label"
              @click="navigate"
            >
              <q-icon :name="item.icon" size="24px" />
              <q-tooltip anchor="center right" self="center left" :offset="[14, 0]">{{ item.label }}</q-tooltip>
            </a>
          </router-link>
        </nav>

        <div class="rail-spacer" />

        <SoundButton />
        <button type="button" class="rail-item rail-profile" :aria-label="`${$t('layout.profile')} — ${userName}`" @click="openProfile">
          <span class="rail-avatar" aria-hidden="true">{{ userInitials }}</span>
          <q-tooltip anchor="center right" self="center left" :offset="[14, 0]">{{ userName }} · {{ userRole }}</q-tooltip>
        </button>
        <button type="button" class="rail-item rail-logout" :aria-label="$t('layout.logout')" @click="doLogout">
          <q-icon name="mdi-logout" size="22px" />
          <q-tooltip anchor="center right" self="center left" :offset="[14, 0]">{{ $t('layout.logout') }}</q-tooltip>
        </button>
      </div>
    </q-drawer>

    <!-- Mobile : la même navigation, en barre du bas -->
    <q-footer v-else class="rail-bottom">
      <nav class="rail-bottom-nav" :aria-label="$t('layout.mainNav')">
        <router-link v-for="item in allItems" :key="item.name" :to="{ name: item.name }" custom v-slot="{ href, navigate }">
          <a :href="href" class="rail-item" :aria-current="isActive(item) ? 'page' : undefined" :aria-label="item.label" @click="navigate">
            <q-icon :name="item.icon" size="24px" />
          </a>
        </router-link>
        <SoundButton placement="top" />
        <button type="button" class="rail-item rail-profile" :aria-label="`${$t('layout.profile')} — ${userName}`" @click="openProfile">
          <span class="rail-avatar" aria-hidden="true">{{ userInitials }}</span>
        </button>
        <button type="button" class="rail-item rail-logout" :aria-label="$t('layout.logout')" @click="doLogout">
          <q-icon name="mdi-logout" size="22px" />
        </button>
      </nav>
    </q-footer>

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
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter, useRoute } from 'vue-router';
import { useQuasar } from 'quasar';
import { useScreen } from 'src/composables/useScreen';
import ProfileDialog from 'src/components/form/user/ProfileDialog.vue';
import SoundButton from 'src/components/sound/SoundButton.vue';
import { AuthStore } from 'src/stores/auth';
import session from 'src/plugin/localStorage';

const i18n = useI18n();
const { t } = i18n;
const router = useRouter();
const route = useRoute();
const $q = useQuasar();
const authStore = AuthStore();

// --- Direction « Le Seuil » : posée sur <body> pour que les fenêtres et menus en profitent.
// Retirée en quittant la mise en page (la partie garde ses styles).
document.body.classList.add('seuil');
onBeforeUnmount(() => document.body.classList.remove('seuil'));

// --- Responsive ---
const { isMobile } = useScreen();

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

const allItems = computed<NavItem[]>(() => (adminItem.value ? [...navItems.value, adminItem.value] : navItems.value));

/** Active on the item's own page and on the pages under it (a world's detail, the admin sub-pages). */
function isActive(item: NavItem): boolean {
  return item.match.includes(String(route.name ?? ''));
}

// --- Focus: after a navigation the content gets the focus, not the navigation link ---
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
  $q.dialog({ component: ProfileDialog }).onOk(() => {
    user.value = session.getUser();
  });
}

function doLogout() {
  authStore.logout();
  void router.push({ name: 'login' });
}
</script>

<style scoped>
/* ---------- Rail (desktop) ---------- */
.rail-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  height: 100%;
  padding: 16px 0;
}
.rail-logo {
  width: 48px;
  height: 48px;
  margin-bottom: 16px;
  border-radius: 50%;
}
.rail-logo svg { width: 100%; height: 100%; display: block; }
.rail-nav { display: flex; flex-direction: column; gap: 8px; }
.rail-spacer { flex: 1; }

.rail-item {
  position: relative;
  width: 56px;
  height: 56px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  color: var(--ink-muted);
  background: none;
  border: 0;
  cursor: pointer;
  text-decoration: none;
  transition: background 0.15s, color 0.15s;
}
.rail-item:hover { background: var(--night-2); color: var(--ink); }
.rail-item[aria-current='page'] { background: var(--night-2); color: var(--gold); }
.rail-item[aria-current='page']::before {
  content: '';
  position: absolute;
  left: -12px;
  top: 12px;
  bottom: 12px;
  width: 4px;
  border-radius: 0 4px 4px 0;
  background: var(--gold);
  box-shadow: 0 0 12px var(--gold);
}
.rail-item--admin { margin-top: 8px; }
.rail-item--admin::after {
  content: '';
  position: absolute;
  top: -9px;
  left: 14px;
  right: 14px;
  height: 1px;
  background: var(--line-soft);
}
.rail-logout:hover { color: #F87171; }

.rail-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--gold);
  color: #111827;
  font-family: var(--font-display);
  font-size: 1.1rem;
  box-shadow: 0 0 0 2px var(--night-2), 0 0 0 4px var(--gold-line);
}

/* ---------- Barre du bas (mobile) ---------- */
.rail-bottom {
  background: rgba(10, 22, 48, 0.97);
  border-top: 1px solid var(--line);
}
.rail-bottom-nav {
  display: flex;
  justify-content: space-around;
  align-items: center;
  height: 64px;
  padding: 0 4px;
}
.rail-bottom .rail-item { width: 48px; height: 48px; }
.rail-bottom .rail-item[aria-current='page']::before {
  left: 10px;
  right: 10px;
  top: auto;
  bottom: -8px;
  width: auto;
  height: 3px;
  border-radius: 3px 3px 0 0;
}
.rail-bottom .rail-avatar { width: 36px; height: 36px; font-size: 1rem; }
</style>
