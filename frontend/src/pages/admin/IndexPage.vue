<template>
  <q-page class="admin-page q-pa-lg">
    <div class="energy-halo" />

    <!-- Header -->
    <header class="admin-header q-mb-lg">
      <div>
        <h4 class="text-gradient q-mb-xs">Administration</h4>
        <p class="text-secondary">Gestion des utilisateurs, invitations et types de personnage.</p>
      </div>
    </header>

    <!-- Tabs -->
    <q-tabs
      v-model="activeTab"
      class="admin-tabs q-mb-lg"
      align="left"
      active-color="primary"
      indicator-color="primary"
      dense
    >
      <q-tab name="users" icon="mdi-account-multiple" label="Utilisateurs" />
      <q-tab name="invitations" icon="mdi-email-fast" label="Invitations" />
      <q-tab name="conditions" icon="mdi-shield-star" label="Conditions" />
    </q-tabs>

    <!-- Users tab -->
    <q-tab-panels v-model="activeTab" animated class="bg-transparent">

      <!-- ===== USERS ===== -->
      <q-tab-panel name="users" class="q-pa-none">
        <div class="row justify-between items-center q-mb-md">
          <div class="text-secondary text-caption">{{ adminStore.users.length }} utilisateur(s)</div>
          <q-btn
            flat
            dense
            icon="mdi-refresh"
            color="accent"
            label="Actualiser"
            no-caps
            @click="adminStore.fetchUsers()"
            :loading="adminStore.loading"
          />
        </div>

        <q-table
          :rows="adminStore.users"
          :columns="userColumns"
          row-key="id"
          :loading="adminStore.loading"
          flat
          class="admin-table"
          :rows-per-page-options="[15, 25, 50]"
        >
          <!-- Rôles -->
          <template #body-cell-roles="props">
            <q-td :props="props">
              <q-badge
                v-for="role in props.row.roles"
                :key="role.id"
                :class="`role-badge role-badge--${role.name.toLowerCase()}`"
                class="q-mr-xs"
              >
                {{ role.name }}
              </q-badge>
            </q-td>
          </template>

          <!-- Statut -->
          <template #body-cell-isEnabled="props">
            <q-td :props="props">
              <q-badge :class="props.row.isEnabled ? 'badge-active' : 'badge-disabled'">
                {{ props.row.isEnabled ? 'Actif' : 'Désactivé' }}
              </q-badge>
            </q-td>
          </template>

          <!-- Date connexion -->
          <template #body-cell-lastLogin="props">
            <q-td :props="props">
              <span class="text-caption text-secondary">{{ formatDate(props.row.lastLogin) }}</span>
            </q-td>
          </template>

          <!-- Actions -->
          <template #body-cell-actions="props">
            <q-td :props="props">
              <q-btn
                flat
                round
                dense
                icon="mdi-pencil"
                color="accent"
                size="sm"
                @click="openEditUser(props.row)"
                aria-label="Modifier"
              >
                <q-tooltip>Modifier les rôles</q-tooltip>
              </q-btn>
              <q-btn
                flat
                round
                dense
                :icon="props.row.isEnabled ? 'mdi-account-off' : 'mdi-account-check'"
                :color="props.row.isEnabled ? 'warning' : 'positive'"
                size="sm"
                @click="toggleUserEnabled(props.row)"
                :aria-label="props.row.isEnabled ? 'Désactiver' : 'Activer'"
              >
                <q-tooltip>{{ props.row.isEnabled ? 'Désactiver' : 'Activer' }}</q-tooltip>
              </q-btn>
              <q-btn
                flat
                round
                dense
                icon="mdi-delete"
                color="negative"
                size="sm"
                @click="confirmDeleteUser(props.row)"
                :disable="props.row.id === currentUserId"
                aria-label="Supprimer"
              >
                <q-tooltip>Supprimer</q-tooltip>
              </q-btn>
            </q-td>
          </template>
        </q-table>
      </q-tab-panel>

      <!-- ===== INVITATIONS ===== -->
      <q-tab-panel name="invitations" class="q-pa-none">
        <div class="row justify-between items-center q-mb-md">
          <div class="text-secondary text-caption">{{ adminStore.invitations.length }} invitation(s)</div>
          <div class="row q-gutter-sm">
            <q-btn
              flat
              dense
              icon="mdi-refresh"
              color="accent"
              label="Actualiser"
              no-caps
              @click="adminStore.fetchInvitations()"
              :loading="adminStore.loading"
            />
            <q-btn
              unelevated
              icon="mdi-plus"
              color="primary"
              label="Nouvelle invitation"
              no-caps
              @click="openCreateInvitation"
            />
          </div>
        </div>

        <q-table
          :rows="adminStore.invitations"
          :columns="invitationColumns"
          row-key="id"
          :loading="adminStore.loading"
          flat
          class="admin-table"
          :rows-per-page-options="[15, 25, 50]"
        >
          <!-- Email -->
          <template #body-cell-email="props">
            <q-td :props="props">
              <span class="text-caption">{{ props.row.email ?? '—' }}</span>
            </q-td>
          </template>

          <!-- Rôle assigné -->
          <template #body-cell-assignedRole="props">
            <q-td :props="props">
              <q-badge :class="`role-badge role-badge--${props.row.assignedRole.toLowerCase()}`">
                {{ props.row.assignedRole }}
              </q-badge>
            </q-td>
          </template>

          <!-- Statut -->
          <template #body-cell-status="props">
            <q-td :props="props">
              <q-badge v-if="props.row.used" class="badge-used">Utilisée</q-badge>
              <q-badge v-else-if="props.row.isExpired" class="badge-expired">Expirée</q-badge>
              <q-badge v-else class="badge-active">Active</q-badge>
            </q-td>
          </template>

          <!-- Date expiration -->
          <template #body-cell-expiresAt="props">
            <q-td :props="props">
              <span class="text-caption text-secondary">{{ formatDate(props.row.expiresAt) }}</span>
            </q-td>
          </template>

          <!-- Créée par -->
          <template #body-cell-createdByPseudo="props">
            <q-td :props="props">
              <span class="text-caption text-secondary">{{ props.row.createdByPseudo }}</span>
            </q-td>
          </template>

          <!-- Actions -->
          <template #body-cell-actions="props">
            <q-td :props="props">
              <q-btn
                flat
                round
                dense
                icon="mdi-link"
                color="accent"
                size="sm"
                @click="copyInvitationLink(props.row)"
                :disable="props.row.used || props.row.isExpired"
                aria-label="Copier le lien"
              >
                <q-tooltip>Copier le lien</q-tooltip>
              </q-btn>
              <q-btn
                flat
                round
                dense
                icon="mdi-cancel"
                color="negative"
                size="sm"
                @click="confirmRevokeInvitation(props.row)"
                :disable="props.row.used || props.row.isExpired"
                aria-label="Révoquer"
              >
                <q-tooltip>Révoquer</q-tooltip>
              </q-btn>
            </q-td>
          </template>
        </q-table>
      </q-tab-panel>
      <!-- ===== CONDITIONS ===== -->
      <q-tab-panel name="conditions" class="q-pa-none">
        <div class="row justify-between items-center q-mb-md">
          <div class="text-secondary text-caption">{{ conditionStore.definitions.length }} condition(s)</div>
          <div class="row q-gutter-sm">
            <q-btn
              flat
              dense
              icon="mdi-refresh"
              color="accent"
              label="Actualiser"
              no-caps
              @click="conditionStore.fetchDefinitions()"
            />
            <q-btn
              unelevated
              icon="mdi-plus"
              color="primary"
              label="Nouvelle condition"
              no-caps
              @click="openCreateCondition"
            />
          </div>
        </div>

        <q-table
          :rows="conditionStore.definitions"
          :columns="conditionColumns"
          row-key="id"
          flat
          class="admin-table"
          :rows-per-page-options="[15, 25, 50]"
        >
          <!-- Icône + couleur -->
          <template #body-cell-iconMdi="props">
            <q-td :props="props">
              <div class="row items-center q-gutter-xs">
                <q-icon :name="props.row.iconMdi" :style="`color: ${props.row.color}`" size="20px" />
                <span class="text-caption">{{ props.row.iconMdi }}</span>
              </div>
            </q-td>
          </template>

          <!-- Couleur -->
          <template #body-cell-color="props">
            <q-td :props="props">
              <div class="row items-center q-gutter-xs">
                <div :style="`width:16px; height:16px; border-radius:4px; background:${props.row.color}; border:1px solid rgba(255,255,255,0.15)`" />
                <span class="text-caption text-secondary">{{ props.row.color }}</span>
              </div>
            </q-td>
          </template>

          <!-- Animation -->
          <template #body-cell-animationType="props">
            <q-td :props="props">
              <span class="text-caption">{{ props.row.animationType }}</span>
              <span class="text-caption text-secondary q-ml-xs">({{ props.row.animationSpeed }})</span>
            </q-td>
          </template>

          <!-- Aura -->
          <template #body-cell-showAura="props">
            <q-td :props="props">
              <q-badge v-if="props.row.showAura" class="badge-active">{{ props.row.auraSize }}</q-badge>
              <span v-else class="text-caption text-secondary">—</span>
            </q-td>
          </template>

          <!-- Actions -->
          <template #body-cell-conditionActions="props">
            <q-td :props="props">
              <q-btn
                flat round dense
                icon="mdi-pencil"
                color="accent"
                size="sm"
                @click="openEditCondition(props.row)"
              >
                <q-tooltip>Modifier</q-tooltip>
              </q-btn>
              <q-btn
                flat round dense
                icon="mdi-delete"
                color="negative"
                size="sm"
                @click="confirmDeleteCondition(props.row)"
              >
                <q-tooltip>Supprimer</q-tooltip>
              </q-btn>
            </q-td>
          </template>
        </q-table>
      </q-tab-panel>
    </q-tab-panels>

    <!-- Dialog: condition -->
    <q-dialog v-model="conditionDialog" persistent>
      <q-card class="admin-dialog condition-dialog">
        <q-card-section>
          <div class="text-h6 text-gradient">{{ editingCondition ? 'Modifier la condition' : 'Nouvelle condition' }}</div>
        </q-card-section>

        <q-card-section class="q-pt-none q-gutter-sm column">
          <div class="row q-gutter-sm">
            <q-input
              v-model="conditionForm.label"
              label="Label *"
              outlined dense color="primary"
              class="admin-input col"
            />
            <q-input
              v-model="conditionForm.key"
              label="Clé unique *"
              outlined dense color="primary"
              class="admin-input col"
              hint="Ex: poisoned, burning"
            />
          </div>

          <div class="row q-gutter-sm items-center">
            <q-input
              v-model="conditionForm.iconMdi"
              label="Icône MDI"
              outlined dense color="primary"
              class="admin-input col"
              hint="Ex: mdi-skull"
            />
            <q-icon
              :name="conditionForm.iconMdi"
              :style="`color: ${conditionForm.color}`"
              size="28px"
              class="q-mt-xs"
            />
          </div>

          <div class="row q-gutter-sm items-center">
            <q-input
              v-model="conditionForm.color"
              label="Couleur (hex)"
              outlined dense color="primary"
              class="admin-input col"
            />
            <input
              type="color"
              :value="conditionForm.color"
              @input="conditionForm.color = ($event.target as HTMLInputElement).value"
              style="width: 40px; height: 40px; border: none; background: none; cursor: pointer; border-radius: 4px;"
            />
          </div>

          <div class="row q-gutter-sm">
            <q-select
              v-model="conditionForm.animationType"
              :options="animationTypeOptions"
              label="Type d'animation"
              outlined dense color="primary"
              class="admin-input col"
            />
            <q-select
              v-model="conditionForm.animationSpeed"
              :options="animationSpeedOptions"
              label="Vitesse"
              outlined dense color="primary"
              class="admin-input col"
            />
          </div>

          <div class="row items-center q-gutter-md">
            <q-toggle
              v-model="conditionForm.showAura"
              label="Afficher aura"
              color="primary"
            />
            <q-select
              v-if="conditionForm.showAura"
              v-model="conditionForm.auraSize"
              :options="auraSizeOptions"
              label="Taille aura"
              outlined dense color="primary"
              class="admin-input"
              style="min-width: 140px"
            />
          </div>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat label="Annuler" color="accent" v-close-popup no-caps />
          <q-btn
            unelevated
            label="Enregistrer"
            color="primary"
            no-caps
            :loading="savingCondition"
            :disable="!conditionForm.label || !conditionForm.key"
            @click="saveCondition"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Dialog: édition utilisateur -->
    <q-dialog v-model="editUserDialog">
      <q-card class="admin-dialog">
        <q-card-section>
          <div class="text-h6 text-gradient">Modifier {{ editingUser?.pseudo }}</div>
        </q-card-section>
        <q-card-section class="q-pt-none">
          <div class="q-mb-md">
            <div class="text-caption text-secondary q-mb-sm">Rôles</div>
            <div class="row q-gutter-sm">
              <q-checkbox
                v-for="role in availableRoles"
                :key="role.id"
                v-model="selectedRoleIds"
                :val="role.id"
                :label="role.name"
                color="primary"
              />
            </div>
          </div>
          <q-toggle
            v-model="editingEnabled"
            label="Compte actif"
            color="primary"
          />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Annuler" color="accent" v-close-popup no-caps />
          <q-btn
            unelevated
            label="Enregistrer"
            color="primary"
            no-caps
            :loading="savingUser"
            @click="saveUser"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Dialog: nouvelle invitation -->
    <q-dialog v-model="createInvitationDialog">
      <q-card class="admin-dialog">
        <q-card-section>
          <div class="text-h6 text-gradient">Nouvelle invitation</div>
        </q-card-section>
        <q-card-section class="q-pt-none q-gutter-sm column">
          <q-input
            v-model="newInvitationEmail"
            label="Email (optionnel)"
            outlined
            dense
            color="primary"
            class="admin-input"
          />
          <q-select
            v-model="newInvitationRole"
            :options="['Player', 'Admin', 'SuperAdmin']"
            label="Rôle assigné"
            outlined
            dense
            color="primary"
            class="admin-input"
          />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Annuler" color="accent" v-close-popup no-caps />
          <q-btn
            unelevated
            label="Créer et copier"
            color="primary"
            no-caps
            :loading="creatingInvitation"
            @click="createInvitation"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useQuasar } from 'quasar';
import { AdminStore } from 'src/stores/admin';
import { ConditionStore } from 'src/stores/condition';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';
import session from 'src/plugin/localStorage';
import type { AdminUserDto, AdminInvitationDto } from 'src/interfaces/api/admin/adminDto';
import type { RoleDto } from 'src/interfaces/api/user/roleDto';
import type { ConditionDefinitionDto } from 'src/interfaces/api/map/conditionDefinitionDto';

const $q = useQuasar();
const adminStore = AdminStore();
const conditionStore = ConditionStore();
const currentUserId = session.getUser()?.id ?? '';

const activeTab = ref('users');

// --- Colonnes tables ---
const userColumns = [
  { name: 'pseudo', label: 'Pseudo', field: 'pseudo', align: 'left' as const, sortable: true },
  { name: 'email', label: 'Email', field: 'email', align: 'left' as const },
  { name: 'roles', label: 'Rôles', field: 'roles', align: 'left' as const },
  { name: 'isEnabled', label: 'Statut', field: 'isEnabled', align: 'center' as const },
  { name: 'lastLogin', label: 'Dernière connexion', field: 'lastLogin', align: 'left' as const, sortable: true },
  { name: 'actions', label: '', field: 'actions', align: 'right' as const },
];

const conditionColumns = [
  { name: 'label', label: 'Label', field: 'label', align: 'left' as const, sortable: true },
  { name: 'key', label: 'Clé', field: 'key', align: 'left' as const },
  { name: 'iconMdi', label: 'Icône', field: 'iconMdi', align: 'left' as const },
  { name: 'color', label: 'Couleur', field: 'color', align: 'left' as const },
  { name: 'animationType', label: 'Animation', field: 'animationType', align: 'left' as const },
  { name: 'showAura', label: 'Aura', field: 'showAura', align: 'center' as const },
  { name: 'conditionActions', label: '', field: 'conditionActions', align: 'right' as const },
];

const invitationColumns = [
  { name: 'email', label: 'Email', field: 'email', align: 'left' as const },
  { name: 'assignedRole', label: 'Rôle', field: 'assignedRole', align: 'left' as const },
  { name: 'status', label: 'Statut', field: 'used', align: 'center' as const },
  { name: 'expiresAt', label: 'Expire le', field: 'expiresAt', align: 'left' as const, sortable: true },
  { name: 'createdByPseudo', label: 'Créée par', field: 'createdByPseudo', align: 'left' as const },
  { name: 'actions', label: '', field: 'actions', align: 'right' as const },
];

// --- Edit user dialog ---
const editUserDialog = ref(false);
const editingUser = ref<AdminUserDto | null>(null);
const selectedRoleIds = ref<string[]>([]);
const editingEnabled = ref(true);
const savingUser = ref(false);
const availableRoles = ref<RoleDto[]>([]);

async function loadRoles() {
  try {
    const { data } = await api.get('role/all');
    availableRoles.value = data as RoleDto[];
  } catch {
    availableRoles.value = [
      { id: '', name: 'Player' },
      { id: '', name: 'Admin' },
      { id: '', name: 'SuperAdmin' },
    ];
  }
}

function openEditUser(user: AdminUserDto) {
  editingUser.value = user;
  selectedRoleIds.value = user.roles.map((r) => r.id);
  editingEnabled.value = user.isEnabled;
  void loadRoles();
  editUserDialog.value = true;
}

async function saveUser() {
  if (!editingUser.value) return;
  savingUser.value = true;
  await adminStore.updateUser(editingUser.value.id, {
    roleIds: selectedRoleIds.value,
    isEnabled: editingEnabled.value,
  });
  savingUser.value = false;
  editUserDialog.value = false;
}

async function toggleUserEnabled(user: AdminUserDto) {
  await adminStore.updateUser(user.id, {
    roleIds: user.roles.map((r) => r.id),
    isEnabled: !user.isEnabled,
  });
}

function confirmDeleteUser(user: AdminUserDto) {
  $q.dialog({
    title: 'Supprimer l\'utilisateur',
    message: `Supprimer définitivement le compte de "${user.pseudo}" ?`,
    cancel: { flat: true, label: 'Annuler', color: 'accent' },
    ok: { unelevated: true, label: 'Supprimer', color: 'negative' },
    persistent: true,
  }).onOk(() => {
    void adminStore.deleteUser(user.id);
  });
}

// --- Create invitation dialog ---
const createInvitationDialog = ref(false);
const newInvitationEmail = ref('');
const newInvitationRole = ref('Player');
const creatingInvitation = ref(false);

function openCreateInvitation() {
  newInvitationEmail.value = '';
  newInvitationRole.value = 'Player';
  createInvitationDialog.value = true;
}

async function createInvitation() {
  creatingInvitation.value = true;
  try {
    const { data } = await api.post('auth/invitation', {
      email: newInvitationEmail.value || null,
      assignedRole: newInvitationRole.value,
    });
    await navigator.clipboard.writeText(data.link);
    notify.doneNotify('Invitation créée. Lien copié dans le presse-papier.');
    createInvitationDialog.value = false;
    await adminStore.fetchInvitations();
  } catch {
    notify.errorNotify('Erreur lors de la création de l\'invitation.');
  } finally {
    creatingInvitation.value = false;
  }
}

async function copyInvitationLink(invitation: AdminInvitationDto) {
  const link = `${window.location.origin}/#/register?token=${invitation.id}`;
  await navigator.clipboard.writeText(link);
  notify.doneNotify('Lien copié dans le presse-papier.');
}

function confirmRevokeInvitation(invitation: AdminInvitationDto) {
  $q.dialog({
    title: 'Révoquer l\'invitation',
    message: `Supprimer cette invitation${invitation.email ? ` pour ${invitation.email}` : ''} ?`,
    cancel: { flat: true, label: 'Annuler', color: 'accent' },
    ok: { unelevated: true, label: 'Révoquer', color: 'negative' },
    persistent: true,
  }).onOk(() => {
    void adminStore.revokeInvitation(invitation.id);
  });
}

// --- Conditions ---
const conditionDialog = ref(false);
const editingCondition = ref<ConditionDefinitionDto | null>(null);
const savingCondition = ref(false);

type ConditionForm = Omit<ConditionDefinitionDto, 'id' | 'createdAt' | 'updatedAt'>;

const emptyForm = (): ConditionForm => ({
  key: '',
  label: '',
  iconMdi: 'mdi-shield-star',
  color: '#ffffff',
  animationType: 'none',
  animationSpeed: 'normal',
  showAura: false,
  auraSize: 'medium',
});
const conditionForm = ref<ConditionForm>(emptyForm());

const animationTypeOptions = ['none', 'pulse', 'glow', 'shake', 'flash', 'rotate'];
const animationSpeedOptions = ['slow', 'normal', 'fast'];
const auraSizeOptions = ['small', 'medium', 'large'];

function openCreateCondition() {
  editingCondition.value = null;
  conditionForm.value = emptyForm();
  conditionDialog.value = true;
}

function openEditCondition(cond: ConditionDefinitionDto) {
  editingCondition.value = cond;
  conditionForm.value = {
    key: cond.key,
    label: cond.label,
    iconMdi: cond.iconMdi,
    color: cond.color,
    animationType: cond.animationType,
    animationSpeed: cond.animationSpeed,
    showAura: cond.showAura,
    auraSize: cond.auraSize,
  };
  conditionDialog.value = true;
}

async function saveCondition() {
  savingCondition.value = true;
  if (editingCondition.value) {
    await conditionStore.updateDefinition(editingCondition.value.id, conditionForm.value);
  } else {
    await conditionStore.createDefinition(conditionForm.value);
  }
  savingCondition.value = false;
  conditionDialog.value = false;
}

function confirmDeleteCondition(cond: ConditionDefinitionDto) {
  $q.dialog({
    title: 'Supprimer la condition',
    message: `Supprimer définitivement "${cond.label}" ?`,
    cancel: { flat: true, label: 'Annuler', color: 'accent' },
    ok: { unelevated: true, label: 'Supprimer', color: 'negative' },
    persistent: true,
  }).onOk(() => {
    void conditionStore.deleteDefinition(cond.id);
  });
}

// --- Utils ---
function formatDate(iso: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// --- Init ---
onMounted(async () => {
  await Promise.all([adminStore.fetchUsers(), adminStore.fetchInvitations(), conditionStore.fetchDefinitions()]);
});
</script>

<style scoped>
.admin-page {
  position: relative;
  max-width: 1200px;
  margin: 0 auto;
}

.admin-header p {
  color: #a08060;
  font-size: 14px;
}

.admin-tabs {
  border-bottom: 1px solid rgba(229, 91, 19, 0.15);
}

.admin-table {
  background: rgba(26, 18, 9, 0.7) !important;
  border: 1px solid rgba(229, 91, 19, 0.12);
  border-radius: 10px;
}

.admin-table :deep(thead tr th) {
  color: #a08060 !important;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  border-bottom: 1px solid rgba(229, 91, 19, 0.12) !important;
}

.admin-table :deep(tbody tr:hover) {
  background: rgba(229, 91, 19, 0.05) !important;
}

.admin-table :deep(tbody tr td) {
  border-bottom: 1px solid rgba(229, 91, 19, 0.06) !important;
  color: #f0e8d8;
}

.role-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
}

.role-badge--superadmin {
  background: rgba(229, 91, 19, 0.2) !important;
  color: #e55b13 !important;
  border: 1px solid rgba(229, 91, 19, 0.4);
}

.role-badge--admin {
  background: rgba(201, 162, 39, 0.2) !important;
  color: #c9a227 !important;
  border: 1px solid rgba(201, 162, 39, 0.4);
}

.role-badge--player {
  background: rgba(160, 128, 96, 0.15) !important;
  color: #a08060 !important;
  border: 1px solid rgba(160, 128, 96, 0.3);
}

.badge-active {
  background: rgba(125, 166, 63, 0.2) !important;
  color: #7da63f !important;
  border: 1px solid rgba(125, 166, 63, 0.4);
  font-size: 11px;
}

.badge-disabled {
  background: rgba(107, 87, 64, 0.2) !important;
  color: #6b5740 !important;
  border: 1px solid rgba(107, 87, 64, 0.3);
  font-size: 11px;
}

.badge-used {
  background: rgba(107, 87, 64, 0.2) !important;
  color: #6b5740 !important;
  border: 1px solid rgba(107, 87, 64, 0.3);
  font-size: 11px;
}

.badge-expired {
  background: rgba(179, 38, 30, 0.15) !important;
  color: #e57373 !important;
  border: 1px solid rgba(179, 38, 30, 0.3);
  font-size: 11px;
}

.admin-dialog {
  background: #1a1209 !important;
  border: 1px solid rgba(229, 91, 19, 0.2);
  border-radius: 12px;
  min-width: 420px;
  color: #f0e8d8;
}

.admin-input :deep(.q-field__control) {
  background: rgba(10, 7, 4, 0.6);
}

.condition-dialog {
  min-width: 520px;
}
</style>
