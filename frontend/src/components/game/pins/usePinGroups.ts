import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import { MapPinStore } from 'src/stores/mapPin';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';

export interface FolderGroup { key: string; folder: string; pins: MapPinDto[] }
export interface LevelGroup { stageId: string; mapName: string; levelName: string; isCurrent: boolean; count: number; folders: FolderGroup[] }

/** Pins of the panel by level then by folder, with the search; the GM has those of every level. */
export function usePinGroups(props: { readonly stageId: string; readonly isMJ: boolean }) {
  const { t } = useI18n();
  const pinStore = MapPinStore();
  const campaignStore = CampaignStore();
  const mapStore = MapStore();
  const search = ref('');

  /** Every level of the campaign; the GM loads all their pins (REST: other levels send no live events). */
  const allStageIds = computed(() => mapStore.maps.flatMap((m) => (m.stages ?? []).map((s) => s.id)));
  watch(
    [() => campaignStore.currentCampaignId, () => allStageIds.value.join(',')],
    ([id]) => { if (id && props.isMJ) void pinStore.fetchByCampaign(id, allStageIds.value); },
    { immediate: true },
  );

  const visibleTo = (pins: MapPinDto[]) => (props.isMJ ? pins : pins.filter((p) => p.isVisibleToPlayers));
  function matches(p: MapPinDto, q: string) {
    if (!q) return true;
    return (
      !!p.title?.toLowerCase().includes(q) ||
      (p.folder ?? '').toLowerCase().includes(q) ||
      (p.content ?? '').replace(/<[^>]+>/g, '').toLowerCase().includes(q)
    );
  }

  function levelName(s: { name?: string | null; level?: number | null }, mapName: string) {
    return s.name && s.name !== mapName ? s.name : t('game.scene.level', { n: s.level ?? 0 });
  }

  /** Pins without a folder first, then the folders by name. */
  function byFolder(stageId: string, pins: MapPinDto[]): FolderGroup[] {
    const groups = new Map<string, MapPinDto[]>();
    for (const pin of pins) {
      const key = pin.folder?.trim() ?? '';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(pin);
    }
    const byTitle = (a: MapPinDto, b: MapPinDto) => (a.title ?? '').localeCompare(b.title ?? '');
    return [...groups.entries()]
      .sort(([a], [b]) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b)))
      .map(([folder, list]) => ({ key: `${stageId}|${folder}`, folder, pins: list.sort(byTitle) }));
  }

  /** Levels with pins (search applied when `q`): shown map first, shown level first, then from top to bottom. */
  function buildGroups(q: string): LevelGroup[] {
    if (!props.isMJ) {
      const pins = visibleTo(pinStore.getPinsByStage(props.stageId)).filter((p) => matches(p, q));
      return pins.length ? [{ stageId: props.stageId, mapName: '', levelName: '', isCurrent: true, count: pins.length, folders: byFolder(props.stageId, pins) }] : [];
    }
    const maps = [...mapStore.maps].sort((a, b) => Number(b.id === mapStore.currentMapId) - Number(a.id === mapStore.currentMapId));
    const result: LevelGroup[] = [];
    for (const m of maps) {
      const stages = [...(m.stages ?? [])].sort((a, b) =>
        Number(b.id === props.stageId) - Number(a.id === props.stageId) || (b.level ?? 0) - (a.level ?? 0));
      for (const s of stages) {
        const pins = visibleTo(pinStore.getPinsByStage(s.id)).filter((p) => matches(p, q));
        if (!pins.length) continue;
        result.push({ stageId: s.id, mapName: m.name ?? '', levelName: levelName(s, m.name ?? ''), isCurrent: s.id === props.stageId, count: pins.length, folders: byFolder(s.id, pins) });
      }
    }
    return result;
  }

  const allGroups = computed(() => buildGroups(''));
  const shownGroups = computed(() => buildGroups(search.value.toLowerCase().trim()));
  const totalPins = computed(() => allGroups.value.reduce((n, g) => n + g.count, 0));
  /** Level headings as soon as a pin lives on another level than the shown one. */
  const showLevelHeads = computed(() => allGroups.value.some((g) => !g.isCurrent));

  return { search, allGroups, shownGroups, totalPins, showLevelHeads };
}
