<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="admin-user-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="user-avatar">{{ initials }}</div>
        <div class="header-info">
          <div class="header-title">{{ props.user.pseudo }}</div>
          <div class="header-subtitle">{{ props.user.email }}</div>
        </div>
        <q-btn flat round dense icon="mdi-close" size="sm" color="grey-4" @click="onDialogCancel" />
      </div>

      <div class="dialog-body">

        <!-- Identité -->
        <div class="section-card">
          <div class="section-header">
            <q-icon name="mdi-account-outline" size="14px" />
            <span>Identité</span>
          </div>
          <div class="fields-row">
            <q-input
              v-model="form.pseudo"
              label="Pseudo"
              outlined dense dark color="primary"
              class="dialog-input"
            >
              <template #prepend>
                <q-icon name="mdi-at" color="primary" size="18px" />
              </template>
            </q-input>
            <q-input
              v-model="form.email"
              label="Email"
              type="email"
              outlined dense dark color="primary"
              class="dialog-input"
            >
              <template #prepend>
                <q-icon name="mdi-email-outline" color="primary" size="18px" />
              </template>
            </q-input>
          </div>
          <div class="fields-row">
            <q-input
              v-model="form.firstName"
              label="Prénom"
              outlined dense dark color="primary"
              class="dialog-input"
            >
              <template #prepend>
                <q-icon name="mdi-account-outline" color="primary" size="18px" />
              </template>
            </q-input>
            <q-input
              v-model="form.lastName"
              label="Nom"
              outlined dense dark color="primary"
              class="dialog-input"
            >
              <template #prepend>
                <q-icon name="mdi-card-account-details-outline" color="primary" size="18px" />
              </template>
            </q-input>
          </div>
        </div>

        <!-- Rôles -->
        <div class="section-card">
          <div class="section-header">
            <q-icon name="mdi-shield-account-outline" size="14px" />
            <span>Rôles</span>
          </div>
          <div class="roles-chips">
            <button
              v-for="role in STATIC_ROLES"
              :key="role.id"
              class="role-chip"
              :class="{ active: selectedRoleIds.includes(role.id) }"
              @click="toggleRole(role.id)"
            >
              <q-icon :name="roleIcon(role.name)" size="14px" />
              {{ role.name }}
            </button>
          </div>
        </div>

        <!-- Statut -->
        <div class="section-card status-row" :class="{ disabled: !form.isEnabled }">
          <div class="status-info">
            <q-icon
              :name="form.isEnabled ? 'mdi-account-check-outline' : 'mdi-account-off-outline'"
              size="20px"
              :class="form.isEnabled ? 'status-icon--active' : 'status-icon--off'"
            />
            <div>
              <div class="status-title">{{ form.isEnabled ? 'Compte actif' : 'Compte désactivé' }}</div>
              <div class="status-desc">{{ form.isEnabled ? 'L\'utilisateur peut se connecter' : 'Accès bloqué' }}</div>
            </div>
          </div>
          <q-toggle v-model="form.isEnabled" color="primary" dark />
        </div>

        <!-- Reset mot de passe -->
        <div class="section-card reset-row">
          <div class="reset-info">
            <q-icon name="mdi-email-lock-outline" size="18px" class="reset-icon" />
            <div>
              <div class="reset-title">Réinitialiser le mot de passe</div>
              <div class="reset-desc">Envoie un lien par email à l'utilisateur</div>
            </div>
          </div>
          <q-btn
            flat no-caps dense
            label="Envoyer"
            class="btn-reset"
            :loading="sendingReset"
            @click="sendReset"
          />
        </div>

      </div>

      <div class="dialog-footer">
        <button class="btn-cancel" @click="onDialogCancel">Annuler</button>
        <q-btn
          unelevated no-caps
          icon="mdi-content-save-outline"
          label="Enregistrer"
          class="btn-submit"
          :loading="saving"
          @click="save"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { AdminStore } from 'src/stores/admin';
import type { AdminUserDto } from 'src/interfaces/api/admin/adminDto';

const props = defineProps<{ user: AdminUserDto }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogCancel, onDialogOK } = useDialogPluginComponent();

const adminStore = AdminStore();

const STATIC_ROLES = [
  { id: '11111111-1111-1111-1111-111111111111', name: 'SuperAdmin' },
  { id: '22222222-2222-2222-2222-222222222222', name: 'Admin' },
  { id: '33333333-3333-3333-3333-333333333333', name: 'Player' },
] as const;

const form = ref({
  pseudo: props.user.pseudo,
  firstName: props.user.firstName,
  lastName: props.user.lastName,
  email: props.user.email,
  isEnabled: props.user.isEnabled,
});

const selectedRoleIds = ref<string[]>(props.user.roles.map((r) => r.id));
const saving = ref(false);
const sendingReset = ref(false);

const initials = computed(() =>
  props.user.pseudo.slice(0, 2).toUpperCase()
);

function roleIcon(name: string): string {
  if (name === 'SuperAdmin') return 'mdi-shield-crown-outline';
  if (name === 'Admin') return 'mdi-shield-half-full';
  return 'mdi-account-outline';
}

function toggleRole(id: string) {
  const idx = selectedRoleIds.value.indexOf(id);
  if (idx >= 0) selectedRoleIds.value.splice(idx, 1);
  else selectedRoleIds.value.push(id);
}

async function save() {
  saving.value = true;
  await adminStore.updateUser(props.user.id, {
    pseudo: form.value.pseudo,
    firstName: form.value.firstName,
    lastName: form.value.lastName,
    email: form.value.email,
    roleIds: selectedRoleIds.value,
    isEnabled: form.value.isEnabled,
  });
  saving.value = false;
  onDialogOK();
}

async function sendReset() {
  sendingReset.value = true;
  await adminStore.sendPasswordReset(props.user.id);
  sendingReset.value = false;
}
</script>

<style scoped lang="scss">
.admin-user-dialog {
  width: 500px;
  max-width: 96vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: rgba(15, 12, 40, 0.92);
  backdrop-filter: blur(28px) saturate(1.6);
  -webkit-backdrop-filter: blur(28px) saturate(1.6);
  border: 1px solid rgba(167, 139, 250, 0.16);
  border-radius: 20px;
  box-shadow:
    0 32px 72px rgba(0, 0, 0, 0.55),
    0 0 0 1px rgba(255, 255, 255, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.07);
  overflow: hidden;
  color: #EEF2FF;
}

/* ── Header bar ── */
.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  flex-shrink: 0;
}

/* ── Header ── */
.dialog-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  background: rgba(99, 102, 241, 0.07);
  border-bottom: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;
}

.user-avatar {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.35) 0%, rgba(167, 139, 250, 0.25) 100%);
  border: 1px solid rgba(167, 139, 250, 0.30);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  font-weight: 700;
  color: #A78BFA;
  letter-spacing: 0.03em;
  flex-shrink: 0;
}

.header-info {
  flex: 1;
  min-width: 0;
}

.header-title {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
  line-height: 1.2;
}

.header-subtitle {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: rgba(165, 180, 252, 0.45);
  margin-top: 1px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ── Body ── */
.dialog-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* ── Section cards ── */
.section-card {
  background: rgba(99, 102, 241, 0.05);
  border: 1px solid rgba(167, 139, 250, 0.10);
  border-radius: 12px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.09em;
  color: rgba(165, 180, 252, 0.45);
}

.fields-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

/* ── Role chips ── */
.roles-chips {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.role-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 20px;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  border: 1px solid rgba(167, 139, 250, 0.18);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(165, 180, 252, 0.50);
  transition: all 150ms ease;

  &:hover {
    border-color: rgba(167, 139, 250, 0.35);
    color: rgba(165, 180, 252, 0.85);
    background: rgba(99, 102, 241, 0.08);
  }

  &.active {
    background: rgba(99, 102, 241, 0.20);
    border-color: rgba(99, 102, 241, 0.55);
    color: #A78BFA;
    box-shadow: 0 0 0 1px rgba(99, 102, 241, 0.25), 0 2px 8px rgba(99, 102, 241, 0.20);
  }
}

/* ── Status row ── */
.status-row {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  transition: border-color 200ms;

  &.disabled {
    border-color: rgba(239, 68, 68, 0.18);
    background: rgba(239, 68, 68, 0.04);
  }
}

.status-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.status-icon--active { color: #34D399; }
.status-icon--off    { color: rgba(248, 113, 113, 0.70); }

.status-title {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 500;
  color: #EEF2FF;
}

.status-desc {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: rgba(165, 180, 252, 0.40);
  margin-top: 1px;
}

/* ── Reset row ── */
.reset-row {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-color: rgba(245, 158, 11, 0.12);
  background: rgba(245, 158, 11, 0.03);
}

.reset-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.reset-icon { color: rgba(251, 191, 36, 0.60); }

.reset-title {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 500;
  color: #EEF2FF;
}

.reset-desc {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: rgba(165, 180, 252, 0.40);
  margin-top: 1px;
}

.btn-reset {
  font-family: 'Inter', sans-serif !important;
  font-size: 12px !important;
  font-weight: 500 !important;
  color: rgba(251, 191, 36, 0.70) !important;
  border: 1px solid rgba(245, 158, 11, 0.25) !important;
  border-radius: 8px !important;
  padding: 4px 14px !important;
  transition: all 150ms !important;

  &:hover {
    color: rgba(251, 191, 36, 0.95) !important;
    border-color: rgba(245, 158, 11, 0.50) !important;
    background: rgba(245, 158, 11, 0.08) !important;
  }
}

/* ── Footer ── */
.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid rgba(167, 139, 250, 0.08);
  flex-shrink: 0;
}

.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.50);
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms, background 150ms;

  &:hover {
    color: rgba(165, 180, 252, 0.90);
    background: rgba(255, 255, 255, 0.05);
  }
}

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;

  &:hover:not([disabled]) {
    box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
    transform: translateY(-1px);
  }
}

/* ── Inputs ── */
.dialog-input {
  :deep(.q-field__control) { background: rgba(255, 255, 255, 0.04); border-radius: 8px; }
  :deep(.q-field--outlined .q-field__control:before) { border-color: rgba(167, 139, 250, 0.18); border-radius: 8px; }
  :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
    border-color: rgba(99, 102, 241, 0.55);
    border-radius: 8px;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.10);
  }
  :deep(.q-field__label) { color: rgba(165, 180, 252, 0.45); font-family: 'Inter', sans-serif; }
  :deep(.q-field__native), :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
  :deep(.q-field__native::placeholder) { color: rgba(165, 180, 252, 0.25); }
  :deep(.q-select__dropdown-icon) { color: rgba(165, 180, 252, 0.40); }
  :deep(.q-field--error .q-field__bottom) { color: #F87171; font-family: 'Inter', sans-serif; font-size: 11px; }
}
</style>
