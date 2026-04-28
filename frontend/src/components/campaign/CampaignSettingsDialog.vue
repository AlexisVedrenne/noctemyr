<template>
  <q-dialog ref="dialogRef" persistent maximized-mobile>
    <q-card class="campaign-settings no-card-hover">
      <!-- HEADER -->
      <q-card-section class="row items-center justify-between header">
        <div class="text-h6">Paramètres de campagne</div>
        <q-btn flat round dense icon="close" @click="dialogRef?.hide()" />
      </q-card-section>

      <q-separator />

      <!-- TABS -->
      <q-tabs v-model="tab" dense align="left" class="tabs" no-caps>
        <q-tab name="general" icon="tune" label="Général" />
        <q-tab name="players" icon="group" label="Joueurs" />
        <q-tab name="system" icon="settings" label="System" />
        <q-tab name="combat" icon="shield" label="Combat" />
      </q-tabs>

      <q-separator />

      <q-card-section class="content">
        <q-tab-panels v-model="tab" animated keep-alive>
          <!-- ================= GENERAL ================= -->
          <q-tab-panel name="general" class="q-pa-none">
            <div class="column q-gutter-md">
              <q-card flat bordered class="section-card no-card-hover">
                <q-card-section>
                  <div class="section-title">Informations générales</div>
                  <div class="text-caption text-grey-7 q-mt-xs">
                    Définissez les informations principales visibles par tous les joueurs de la
                    campagne.
                  </div>

                  <div class="column q-gutter-md q-mt-md">
                    <!-- Cover -->
                    <div>
                      <div class="text-caption text-grey-7 q-mb-sm">Image de couverture</div>
                      <div class="row items-center q-gutter-sm">
                        <q-img
                          v-if="coverMediaFileId"
                          :src="`${apiBase}/media/file/${coverMediaFileId}?thumbnail=true`"
                          height="60px"
                          width="100px"
                          style="border-radius: 6px; object-fit: cover"
                          class="bg-grey-9"
                        />
                        <div v-else class="cover-placeholder row items-center justify-center text-grey-6">
                          <q-icon name="image" size="24px" />
                        </div>
                        <q-btn flat dense icon="mdi-image-multiple" label="Choisir" no-caps size="sm" color="accent" @click="openMediaExplorer = true" />
                        <q-btn v-if="coverMediaFileId" flat dense icon="close" size="sm" color="negative" @click="coverMediaFileId = null" />
                      </div>
                    </div>

                    <div>
                      <q-input v-model="name" label="Nom de la campagne" outlined dense />
                      <div class="text-caption text-grey-6 q-mt-xs">
                        Nom affiché dans les menus et invitations (ex : “Chroniques d’Eldoria").
                      </div>
                    </div>

                    <div>
                      <q-input
                        v-model="description"
                        label="Description"
                        type="textarea"
                        autogrow
                        outlined
                        dense
                      />
                      <div class="text-caption text-grey-6 q-mt-xs">
                        Décris le contexte, le ton et les objectifs de la campagne.
                      </div>
                    </div>

                    <!-- Tags -->
                    <div>
                      <q-select
                        v-model="tags"
                        label="Tags"
                        outlined
                        dense
                        multiple
                        use-chips
                        use-input
                        hide-dropdown-icon
                        input-debounce="0"
                        new-value-mode="add-unique"
                        :options="[]"
                      />
                      <div class="text-caption text-grey-6 q-mt-xs">
                        Appuie sur Entrée pour ajouter un tag. Ex : “fantaisie", “low-level".
                      </div>
                    </div>

                    <!-- Visibilité -->
                    <div>
                      <q-toggle
                        v-model="isPublic"
                        color="accent"
                        label="Campagne publique dans l’univers"
                      />
                      <div class="text-caption text-grey-6">
                        Si activé, la campagne est visible par tous les membres de l’univers.
                      </div>
                    </div>
                  </div>

                  <div class="row justify-end q-mt-md">
                    <q-btn
                      color="primary"
                      icon="save"
                      label="Enregistrer"
                      no-caps
                      :loading="saving"
                      @click="saveGeneral"
                    />
                  </div>
                </q-card-section>
              </q-card>
            </div>
          </q-tab-panel>

          <!-- ================= PLAYERS ================= -->
          <q-tab-panel name="players" class="q-pa-none">
            <div class="column q-gutter-md">
              <!-- ADD PLAYER -->
              <q-card flat bordered class="section-card no-card-hover">
                <q-card-section>
                  <div class="section-title">Ajouter un joueur</div>
                  <div class="text-caption text-grey-7 q-mt-xs">
                    Ajoute un utilisateur existant via son identifiant et définis son rôle.
                  </div>

                  <q-form @submit="addPlayer" class="row q-col-gutter-sm q-mt-md items-center">
                    <div class="col">
                      <q-input v-model="searchUserId" label="ID utilisateur" outlined dense />
                      <div class="text-caption text-grey-6 q-mt-xs">
                        Identifiant unique du joueur (fourni par le système).
                      </div>
                    </div>

                    <div style="min-width: 160px">
                      <q-select
                        v-model="newPlayerRole"
                        :options="roleOptions"
                        outlined
                        dense
                        emit-value
                        map-options
                        label="Rôle"
                      />
                      <div class="text-caption text-grey-6 q-mt-xs">
                        Définit les permissions initiales du joueur.
                      </div>
                    </div>

                    <q-btn
                      color="primary"
                      icon="person_add"
                      no-caps
                      :loading="addingPlayer"
                      type="submit"
                    />
                  </q-form>
                </q-card-section>
              </q-card>

              <!-- PLAYER LIST -->
              <q-card flat bordered class="section-card no-card-hover">
                <q-card-section>
                  <div class="section-title">Joueurs</div>
                  <div class="text-caption text-grey-7 q-mt-xs">
                    Liste des participants et leurs rôles dans la campagne.
                  </div>
                </q-card-section>

                <q-separator />

                <q-list separator>
                  <q-item v-for="(p, index) in players" :key="index">
                    <q-item-section avatar>
                      <q-avatar size="36px" color="grey-8">
                        <q-icon name="person" color="white" />
                      </q-avatar>
                    </q-item-section>

                    <q-item-section>
                      <q-item-label>{{ p.pseudo || 'Inconnu' }}</q-item-label>
                      <q-item-label caption> {{ p.firstName }} {{ p.lastName }} </q-item-label>
                    </q-item-section>

                    <q-item-section side>
                      <div class="row items-center q-gutter-sm">
                        <q-select
                          :model-value="p.campaignRole"
                          :options="roleOptions"
                          outlined
                          dense
                          emit-value
                          map-options
                          @update:model-value="(r) => updateRole(p.id!, r)"
                        />

                        <q-btn
                          flat
                          round
                          dense
                          icon="delete"
                          color="negative"
                          @click="removePlayer(p.id!)"
                        />
                      </div>
                    </q-item-section>
                  </q-item>

                  <q-item v-if="players.length === 0">
                    <q-item-section class="text-center text-grey-6 q-py-md">
                      Aucun joueur
                    </q-item-section>
                  </q-item>
                </q-list>
              </q-card>

              <!-- PERMISSIONS -->
              <q-card flat bordered class="section-card no-card-hover">
                <q-card-section>
                  <div class="section-title">Permissions des joueurs</div>
                  <div class="text-caption text-grey-7 q-mt-xs">
                    Contrôle ce que les joueurs peuvent faire dans la partie.
                  </div>

                  <div class="column q-gutter-sm q-mt-md">
                    <q-toggle
                      v-model="engine.permissions.playersCanMoveTokens"
                      label="Déplacer tokens"
                    />
                    <div class="text-caption text-grey-6">
                      Autorise le déplacement des éléments sur la carte.
                    </div>


                    <q-toggle v-model="engine.permissions.playersCanRollDice" label="Lancer dés" />
                    <div class="text-caption text-grey-6">
                      Autorise les jets de dés côté joueur.
                    </div>

                    <q-toggle
                      v-model="engine.permissions.playersCanEditCharacters"
                      label="Éditer personnages"
                    />
                    <div class="text-caption text-grey-6">
                      Permet la modification des fiches personnages.
                    </div>
                  </div>
                </q-card-section>
              </q-card>
            </div>
          </q-tab-panel>

          <!-- ================= SYSTEM ================= -->
          <q-tab-panel name="system" class="q-pa-none">
            <div class="column q-gutter-md">
              <!-- SYSTEM CORE -->
              <q-card flat bordered class="section-card no-card-hover">
                <q-card-section>
                  <div class="section-title">Système de jeu</div>
                  <div class="text-caption text-grey-7 q-mt-xs">
                    Choisis le système de règles utilisé pour cette campagne.
                  </div>

                  <div class="column q-gutter-md q-mt-md">
                    <div>
                      <q-select
                        v-model="engine.ruleset.system"
                        :options="rulesetOptions"
                        outlined
                        dense
                        emit-value
                        map-options
                        label="Système de jeu"
                      />
                      <div class="text-caption text-grey-6 q-mt-xs">
                        Définit l'univers de règles (dés, attributs, compétences) de la campagne.
                      </div>
                    </div>

                    <div v-if="engine.ruleset.system === 'custom'">
                      <q-input
                        v-model="engine.ruleset.customName"
                        label="Nom du système personnalisé"
                        outlined
                        dense
                        placeholder="ex : Maison de règles — Ère du Dragon"
                      />
                      <div class="text-caption text-grey-6 q-mt-xs">
                        Nom libre pour identifier ton système maison.
                      </div>
                    </div>

                    <div>
                      <q-input
                        v-model="engine.ruleset.edition"
                        label="Édition / Version"
                        outlined
                        dense
                        placeholder="ex : 5e, 2e, Revised..."
                      />
                      <div class="text-caption text-grey-6 q-mt-xs">
                        Précise l'édition si plusieurs versions coexistent.
                      </div>
                    </div>
                  </div>
                </q-card-section>
              </q-card>

              <!-- GAMEPLAY LAYER -->
              <q-card flat bordered class="section-card no-card-hover">
                <q-card-section>
                  <div class="section-title">Paramètres de gameplay</div>
                  <div class="text-caption text-grey-7 q-mt-xs">
                    Ajuste la manière dont les règles du système sont appliquées en jeu.
                  </div>

                  <div class="q-mt-md">
                    <!-- MODE -->
                    <q-select
                      v-model="engine.gameplay.mode"
                      :options="[
                        { label: 'Roleplay', value: 'roleplay' },
                        { label: 'Tactique', value: 'tactical' },
                        { label: 'Sandbox', value: 'sandbox' },
                      ]"
                      outlined
                      dense
                      emit-value
                      map-options
                      label="Orientation du gameplay"
                    />
                    <div class="text-caption text-grey-6 q-mt-xs">
                      Définit le style dominant de la partie : narration, stratégie ou liberté
                      totale.
                    </div>
                  </div>

                  <div class="row q-col-gutter-md q-mt-md">
                    <div class="col">
                      <q-toggle v-model="engine.gameplay.turnBased" label="Tour par tour" />
                      <div class="text-caption text-grey-6">
                        Structure les actions en phases successives.
                      </div>
                    </div>

                    <div class="col">
                      <q-toggle v-model="engine.gameplay.realTime" label="Temps réel" />
                      <div class="text-caption text-grey-6">
                        Les actions sont résolues en continu sans tours définis.
                      </div>
                    </div>

                    <div class="col">
                      <q-toggle v-model="engine.gameplay.gridBased" label="Grille tactique" />
                      <div class="text-caption text-grey-6">
                        Active l’utilisation d’une grille pour les déplacements et combats.
                      </div>
                    </div>
                  </div>
                </q-card-section>
              </q-card>
            </div>
          </q-tab-panel>

          <!-- ================= COMBAT ================= -->
          <q-tab-panel name="combat" class="q-pa-none">
            <div class="column q-gutter-md">
              <q-card flat bordered class="section-card no-card-hover">
                <q-card-section>
                  <div class="section-title">Combat</div>
                  <div class="text-caption text-grey-7 q-mt-xs">
                    Paramètres de gestion des combats et de l’initiative.
                  </div>

                  <q-select
                    v-model="engine.combat.initiativeMode"
                    :options="[
                      { label: 'Auto', value: 'auto' },
                      { label: 'Manuel', value: 'manual' },
                    ]"
                    outlined
                    dense
                    emit-value
                    map-options
                    label="Initiative"
                  />

                  <div class="text-caption text-grey-6 q-mt-xs">
                    Définit comment l’ordre des tours est calculé.
                  </div>

                  <div class="column q-gutter-sm q-mt-md">
                    <div>
                      <q-toggle
                        v-model="engine.combat.statusEffectsEnabled"
                        label="Effets de statut"
                      />
                      <div class="text-caption text-grey-6">
                        Active les effets (poison, stun, etc.).
                      </div>
                    </div>

                    <div>
                      <q-toggle
                        v-model="engine.combat.showHpToPlayers"
                        label="HP visibles joueurs"
                      />
                      <div class="text-caption text-grey-6">
                        Affiche ou masque les points de vie.
                      </div>
                    </div>
                  </div>
                </q-card-section>
              </q-card>
            </div>
          </q-tab-panel>
        </q-tab-panels>
      </q-card-section>
    </q-card>
  </q-dialog>

  <!-- Media Explorer dialog -->
  <q-dialog v-model="openMediaExplorer">
    <q-card style="width: 90rem; max-width: 80vw">
      <q-card-section>
        <MediaExplorer
          :modelValue="folders"
          :baseFileUrl="`media/file`"
          :creatFolder="creatingFolder"
          @refresh="refreshFolders"
          @select:file="selectFile"
        />
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { CampaignStore } from 'src/stores/campaign';
import { MediaStore } from 'src/stores/media';
import type { CampaignPlayerDto } from 'src/interfaces/api/world/campaignPlayerDto';
import MediaExplorer from 'src/components/media/MediaExplorer.vue';
import dialog from 'src/plugin/dialog';
import { api } from 'src/boot/axios';

const apiBase = api.defaults.baseURL ?? '';

const props = defineProps<{
  campaignId: string | null;
}>();

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef } = useDialogPluginComponent();

const campaignStore = CampaignStore();

const mediaStore = MediaStore();

const tab = ref<'general' | 'players' | 'system' | 'combat'>('general');
const name = ref('');
const description = ref('');
const tags = ref<string[]>([]);
const isPublic = ref(false);
const coverMediaFileId = ref<string | null>(null);
const openMediaExplorer = ref(false);
const folders = ref([]);
const creatingFolder = ref({ entityId: '', entityType: 'Campaign', name: null as string | null, parentId: null as string | null });
const saving = ref(false);
const searchUserId = ref('');
const newPlayerRole = ref('Player');
const addingPlayer = ref(false);
const rulesetOptions = [
  { label: 'Donjons & Dragons 5e', value: 'dnd5e' },
  { label: 'Pathfinder 2e', value: 'pf2e' },
  { label: 'Call of Cthulhu 7e', value: 'coc7' },
  { label: 'Savage Worlds', value: 'savage' },
  { label: 'GURPS', value: 'gurps' },
  { label: 'OSR / Retroclone', value: 'osr' },
  { label: 'Warhammer Fantasy RPG', value: 'wfrp' },
  { label: 'Starfinder', value: 'starfinder' },
  { label: 'Personnalisé', value: 'custom' },
];

const engine = ref({
  ruleset: {
    system: 'dnd5e',
    edition: '',
    customName: '',
  },

  gameplay: {
    mode: 'roleplay',
    turnBased: true,
    realTime: false,
    gridBased: true,
  },

  dice: {
    visibility: 'public',
    advantageRule: true,
  },

  combat: {
    initiativeMode: 'auto',
    showHpToPlayers: true,
    statusEffectsEnabled: true,
  },

  permissions: {
    playersCanMoveTokens: true,
    playersCanRollDice: true,
    playersCanEditCharacters: false,
  },

  sync: {
    autosaveIntervalMs: 2000,
  },

  ui: {
    cinematicMode: false,
    showGridByDefault: true,
    floatingText: true,
  },
});

const players = computed<CampaignPlayerDto[]>(() => campaignStore.currentPlayers ?? []);

const roleOptions = [
  { label: 'Joueur', value: 'Player' },
  { label: 'Co-MJ', value: 'GameMaster' },
  { label: 'Observateur', value: 'Observer' },
];

onMounted(async () => {
  const c = campaignStore.currentCampaign;
  name.value = c?.name ?? '';
  description.value = c?.description ?? '';
  tags.value = c?.tags ? c.tags.split(',').map((t) => t.trim()).filter(Boolean) : [];
  isPublic.value = c?.isPublic ?? false;
  coverMediaFileId.value = c?.cover?.id ?? null;
  if (props.campaignId) {
    creatingFolder.value.entityId = props.campaignId;
    folders.value = await mediaStore.fetchAllFolder('Campaign', props.campaignId);
    await campaignStore.fetchAllPlayerInCampaign();
  }
});

async function refreshFolders() {
  if (props.campaignId)
    folders.value = await mediaStore.fetchAllFolder('Campaign', props.campaignId);
}

function selectFile(mediaFileId: string) {
  coverMediaFileId.value = mediaFileId;
  openMediaExplorer.value = false;
}

async function saveGeneral() {
  if (!campaignStore.currentCampaign) return;
  saving.value = true;
  try {
    await campaignStore.updateCampign({
      ...campaignStore.currentCampaign,
      name: name.value,
      description: description.value,
      tags: tags.value.join(','),
      isPublic: isPublic.value,
      coverMediaFileId: coverMediaFileId.value ?? undefined,
    });
  } finally {
    saving.value = false;
  }
}

function addPlayer() {
  dialog.showDialog(
    'Merci de confirmer',
    'Êtes-vous sûr de vouloir ajouter ce joueur à la campagne ?',
    'Confirmer et ajouter',
    async () => {
      if (!props.campaignId || !searchUserId.value.trim()) return;
      addingPlayer.value = true;
      try {
        await campaignStore.addPlayer(
          props.campaignId,
          searchUserId.value.trim(),
          newPlayerRole.value,
        );
        searchUserId.value = '';
      } finally {
        addingPlayer.value = false;
      }
    },
  );
}

function removePlayer(playerId: string) {
  dialog.showDialog(
    'Attention !',
    'Êtes-vous sûr de vouloir retirer ce joueur de la campagne ?',
    'Confirmer et supprimer',
    async () => {
      if (!props.campaignId) return;
      await campaignStore.removePlayer(props.campaignId, playerId);
    },
  );
}

async function updateRole(playerId: string, role: string) {
  if (!props.campaignId) return;
  await campaignStore.updatePlayerRole(props.campaignId, playerId, role);
}
</script>

<style scoped>
.campaign-settings {
  width: 620px;
  max-width: 95vw;
}

.header {
  padding-bottom: 8px;
}

.tabs {
  padding: 0 12px;
}

.content {
  padding: 16px;
}

/* Cards sections */
.section-card {
  border-radius: 12px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
}

.section-subtitle {
  font-size: 12px;
  color: #8a8a8a;
  margin-top: 2px;
}
</style>
