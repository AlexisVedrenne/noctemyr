import { onBeforeUnmount, watch } from 'vue';
import { realtime } from 'src/boot/realtime';
import { CharacterStore } from 'src/stores/character';
import { TokenStore } from 'src/stores/token';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import { CombatStore } from 'src/stores/combat';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import { InventoryStore } from 'src/stores/inventory';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';

// SignalR payloads leave out null fields: a field the GM cleared (player, images, wardrobe, folder)
// (or, for a player, the sheet of a GM's character) is absent from CharacterUpdated and must be cleared here, not kept from the old copy.
const CLEARABLE_FIELDS = ['owner', 'mediaFileId', 'tokenMediaFileId', 'wardrobeFolderId', 'folderId', 'sheetData', 'publicSheet'] as const;
function mergeCharacter<T extends object>(old: T, incoming: CharacterDto): T {
  const next: Record<string, unknown> = { ...old, ...incoming };
  for (const key of CLEARABLE_FIELDS) {
    if (!(key in incoming)) next[key] = null;
  }
  return next as T;
}

// function getClientId(): string {
//   const key = 'noctaris-client-id';
//   let v = '';
//   try {
//     v = localStorage.getItem(key) || '';
//     if (!v) {
//       v =
//         globalThis.crypto?.randomUUID?.() ??
//         `cid-${Date.now()}-${Math.random().toString(36).slice(2)}`;
//       localStorage.setItem(key, v);
//     }
//   } catch (e) {
//     console.error(e);
//   }
//   return v;
// }

export function useRealtimeCampaign(getCampaignId: () => string | null) {
  const characterStore = CharacterStore();
  const tokenStore = TokenStore();
  const mapStore = MapStore();
  const campaignStore = CampaignStore();
  const inventoryStore = InventoryStore();
  const combatStore = CombatStore();

  // Handlers
  realtime.setHandlers({
    onCharacterCreated: (campaignId, character) => {
      const current = getCampaignId();
      if (current !== campaignId) return;
      // Insert into current campaign list if not there
      const arr = characterStore.currentCharacters || [];
      if (!arr.find((c) => c.id === character.id)) {
        characterStore.currentCharacters = [...arr, character];
      }
    },
    onCharacterUpdated: (campaignId, character) => {
      const current = getCampaignId();
      if (current !== campaignId) return;
      // Upsert character in campaign list
      const arr = characterStore.currentCharacters || [];
      const idx = arr.findIndex((c) => c.id === character.id);
      if (idx >= 0) {
        // Its tokens now use other inventories (own / shared): reload them when shown.
        // Same when this campaign turned a shared character's sync on / off (its own inventory or the shared one).
        if ((arr[idx]!.tokensShareInventory ?? true) !== (character.tokensShareInventory ?? true)
          || (arr[idx]!.isSynced ?? true) !== (character.isSynced ?? true)) {
          inventoryStore.forgetCharacter(character.id);
        }
        const next = arr.slice();
        next[idx] = mergeCharacter(arr[idx]!, character);
        characterStore.currentCharacters = next;
      } else {
        characterStore.currentCharacters = [...arr, character];
      }
      // Sync embedded character in tokens across all stages
      try {
        const stages = Object.keys(tokenStore.tokensByStage || {});
        for (const sid of stages) {
          const list = tokenStore.tokensByStage[sid] || [];
          for (const t of list) {
            if (t.character?.id === character.id) {
              t.character = mergeCharacter(t.character, character);
            }
          }
        }
      } catch (e) {
        console.error(e);
      }
    },
    onCharacterDeleted: (campaignId, characterId) => {
      const current = getCampaignId();
      if (current !== campaignId) return;
      // Remove from character list
      characterStore.currentCharacters = (characterStore.currentCharacters || []).filter(
        (c) => c.id !== characterId,
      );
      // Remove any tokens linked to this character
      try {
        const stages = Object.keys(tokenStore.tokensByStage || {});
        for (const sid of stages) {
          const arr = tokenStore.tokensByStage[sid] || [];
          tokenStore.tokensByStage[sid] = arr.filter((t) => t.character?.id !== characterId);
          if (
            tokenStore.selected.stageId === sid &&
            tokenStore.selected.tokenId &&
            !tokenStore.tokensByStage[sid].find((t) => t.id === tokenStore.selected.tokenId)
          ) {
            tokenStore.selected.stageId = null;
            tokenStore.selected.tokenId = null;
          }
        }
      } catch (e) {
        console.error(e);
      }
    },
  });

  // Map + Stage (campaign-level) events
  realtime.setHandlers({
    onMapCreated: (campaignId, map) => {
      const current = getCampaignId();
      if (current !== campaignId) return;
      const exists = mapStore.maps.find((m) => m.id === map.id);
      if (!exists) {
        const next = [...mapStore.maps, map];
        mapStore.$patch({ maps: next });
      }
    },
    onMapUpdated: (campaignId, map) => {
      const current = getCampaignId();
      if (current !== campaignId) return;
      const idx = mapStore.maps.findIndex((m) => m.id === map.id);
      if (idx >= 0) {
        const next = mapStore.maps.map((m, i) => (i === idx ? { ...m, ...map } : m));
        mapStore.$patch({ maps: next });
      } else {
        const next = [...mapStore.maps, map];
        mapStore.$patch({ maps: next });
      }
    },
    onMapDeleted: (campaignId, mapId) => {
      const current = getCampaignId();
      if (current !== campaignId) return;
      const next = mapStore.maps.filter((m) => m.id !== mapId);
      mapStore.$patch({ maps: next });
      if (mapStore.currentMapId === mapId) {
        const newCurrent = next[0]?.id ?? null;
        mapStore.$patch({ currentMapId: newCurrent });
        const stages = next.find((m) => m.id === newCurrent)?.stages || [];
        const firstStage = stages[0];
        mapStore.$patch({ currentStageLevel: firstStage ? (firstStage.level ?? 0) : 0 });
      }
    },
    onStageCreated: (campaignId, mapId, stage) => {
      const current = getCampaignId();
      if (current !== campaignId) return;
      const idx = mapStore.maps.findIndex((mm) => mm.id === mapId);
      if (idx < 0) return;
      const m = mapStore.maps[idx];
      const exists = (m!.stages || []).find((s) => s.id === stage.id);
      if (exists) return;
      const updated = { ...m, stages: [...(m!.stages || []), stage].slice() };
      const next = mapStore.maps.map((mm, i) => (i === idx ? updated : mm));
      mapStore.$patch({ maps: next });
    },
    onStageDeleted: (campaignId, mapId, stageId) => {
      const current = getCampaignId();
      if (current !== campaignId) return;
      const idx = mapStore.maps.findIndex((mm) => mm.id === mapId);
      if (idx < 0) return;
      const m = mapStore.maps[idx];
      const newStages = (m!.stages || []).filter((s) => s.id !== stageId);
      const updated = { ...m, stages: newStages };
      const next = mapStore.maps.map((mm, i) => (i === idx ? updated : mm));
      mapStore.$patch({ maps: next });
      if (
        mapStore.currentStage?.id === stageId ||
        !newStages.find((s) => s.level === mapStore.currentStageLevel)
      ) {
        const first = newStages[0];
        mapStore.$patch({ currentStageLevel: first ? (first.level ?? 0) : 0 });
      }
    },
  });

  realtime.setHandlers({
    onCampaignStatusChanged: (campaignId, status) => {
      const current = getCampaignId();
      if (current !== campaignId) return;
      if (campaignStore.currentCampaign) {
        campaignStore.currentCampaign = { ...campaignStore.currentCampaign, status };
      }
    },
    onCampaignSettingsChanged: (campaignId, settingsJson) => {
      const current = getCampaignId();
      if (current !== campaignId) return;
      if (campaignStore.currentCampaign) {
        campaignStore.currentCampaign = { ...campaignStore.currentCampaign, settingsJson };
      }
      // What a player receives depends on the settings (HP in the fight, Defense of the targets).
      if (campaignStore.myRole !== 'Owner' && campaignStore.myRole !== 'GameMaster') {
        for (const stageId of Object.keys(tokenStore.tokensByStage)) void tokenStore.fetchAllByStage(stageId);
        if (combatStore.session) void combatStore.fetchActive(campaignId);
      }
    },
    // Always applied (no origin check): the GM's other pages follow too.
    onGameSystemConfigChanged: (campaignId, gameSystemConfig) => {
      if (getCampaignId() !== campaignId) return;
      if (campaignStore.currentCampaign) {
        campaignStore.currentCampaign = { ...campaignStore.currentCampaign, gameSystemConfig };
      }
    },
    onCampaignPlayersChanged: (campaignId) => {
      if (getCampaignId() !== campaignId) return;
      void campaignStore.fetchAllPlayerInCampaign();
    },
    // Removed by the GM: leave the game (the server has already cut this campaign's events).
    onCampaignRoleChanged: (campaignId) => {
      if (getCampaignId() !== campaignId) return;
      notify.infoNotify(t('notify.campaign.roleChanged'));
    },
    onCampaignAccessRevoked: (campaignId) => {
      if (getCampaignId() !== campaignId) return;
      notify.warningNotify(t('notify.campaign.accessRevoked'));
      void campaignStore.fetchAll().finally(() => { window.location.hash = '#/campaign'; });
    },
  });

  realtime.setHandlers({
  });

  // Manage campaign group membership
  let last: string | null = null;
  watch(
    () => getCampaignId(),
    async (cid) => {
      if (cid === last) return;
      if (last) await realtime.leaveCampaign(last);
      last = cid;
      if (cid) await realtime.joinCampaign(cid);
    },
    { immediate: true },
  );

  onBeforeUnmount(async () => {
    if (last) await realtime.leaveCampaign(last);
  });
}
