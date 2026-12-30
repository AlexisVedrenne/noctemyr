import { computed, inject, provide, ref, shallowRef, watch, type InjectionKey, type Ref } from 'vue';
import type { CombatTarget } from 'src/game-systems/combatTypes';
import type { SheetAction, SheetActionsProps } from 'src/game-systems/core/sheetActions';
import { tokenSheet } from 'src/game-systems/core/sheetAccess';
import type { QuickActionDto, SaveQuickActionDto } from 'src/interfaces/api/character/quickActionDto';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';
import { ChatStore } from 'src/stores/chat';
import { CombatStore } from 'src/stores/combat';
import { QuickActionStore, quickActionKey } from 'src/stores/quickAction';
import { useCampaignPermissions } from './useCampaignPermissions';

/** Same limit as the server. */
export const MAX_QUICK_ACTIONS = 12;

interface Options {
  isMJ: Readonly<Ref<boolean>>;
  currentUserId: Readonly<Ref<string | null>>;
  tokens: Readonly<Ref<TokenDto[]>>;
  selectedToken: Readonly<Ref<TokenDto | null>>;
  combatTarget: Readonly<Ref<CombatTarget | null>>;
}

/** A shortcut as the bar shows it. */
export interface QuickItem {
  id: string;
  label: string;
  icon: string;
  hint: string | null;
  disabled: boolean;
  /** Pinned, but the sheet does not have it any more (spell changed): kept, greyed. */
  missing: boolean;
}

/**
 * Shortcut bar: whose it is, its shortcuts, and running them. Bar of the selected token when the user controls it;
 * otherwise a player keeps the bar of their own character (played without a map, or another token looked at).
 * What the sheet can do comes from the game system (`actions`, given by QuickActionRunner).
 */
function createQuickActions({ isMJ, currentUserId, tokens, selectedToken, combatTarget }: Options) {
  const campaign = CampaignStore();
  const characterStore = CharacterStore();
  const chat = ChatStore();
  const combat = CombatStore();
  const store = QuickActionStore();
  const { canRollDice, canEditCharacters } = useCampaignPermissions();

  const campaignId = computed(() => campaign.currentCampaignId ?? null);
  const mine = computed(() => characterStore.currentCharacters.filter((c) => !!currentUserId.value && c.owner?.id === currentUserId.value));

  // A player with several characters: the last one they selected.
  const lastId = ref<string | null>(null);
  watch(() => selectedToken.value?.character?.id, (id) => {
    if (id && mine.value.some((c) => c.id === id)) lastId.value = id;
  }, { immediate: true });

  const subject = computed(() => {
    const selected = selectedToken.value;
    if (selected?.character && (isMJ.value || selected.character.owner?.id === currentUserId.value))
      return { character: selected.character, token: selected as TokenDto | null };
    if (isMJ.value) return null;
    const character = mine.value.find((c) => c.id === lastId.value) ?? mine.value[0];
    if (!character) return null;
    return { character, token: tokens.value.find((tk) => tk.character?.id === character.id) ?? null };
  });
  const characterId = computed(() => subject.value?.character.id ?? null);
  const characterName = computed(() => subject.value?.character.name ?? '');

  /** What the runner gives to the game system, as the open sheet gets it. */
  const sheetProps = computed<SheetActionsProps | null>(() => {
    const s = subject.value;
    if (!s || !campaignId.value) return null;
    return {
      characterId: s.character.id,
      tokenId: s.token?.id ?? null,
      inCombat: combat.hasActiveSession,
      target: combatTarget.value,
      sheetData: s.token ? tokenSheet(s.token) : s.character.sheetData,
      canEdit: isMJ.value || canEditCharacters(),
      campaignId: campaignId.value,
      authorId: s.character.id,
    };
  });

  const actions = shallowRef<SheetAction[]>([]);
  function setActions(list: SheetAction[]) { actions.value = list; }

  const pins = computed<QuickActionDto[]>(() =>
    (characterId.value && campaignId.value ? store.byKey[quickActionKey(characterId.value, campaignId.value)] : null) ?? []);
  /** False until the saved list is there: nothing may be saved over it before. */
  const loaded = computed(() => !!characterId.value && !!campaignId.value && !!store.byKey[quickActionKey(characterId.value, campaignId.value)]);
  watch([characterId, campaignId], ([character, id]) => {
    // Failing to load leaves the bar out; it is asked again with the next character.
    if (character && id && !store.byKey[quickActionKey(character, id)]) store.fetch(character, id).catch(() => {});
  }, { immediate: true });

  const diceOff = computed(() => !isMJ.value && !canRollDice());
  const items = computed<QuickItem[]>(() => pins.value.map((pin) => {
    if (pin.formula) return { id: pin.id, label: pin.label, icon: 'mdi-dice-multiple-outline', hint: pin.formula, disabled: diceOff.value, missing: false };
    const action = actions.value.find((a) => a.key === pin.actionKey);
    return {
      id: pin.id,
      // Empty while the texts of the system load.
      label: action?.label || pin.label,
      icon: action?.icon ?? 'mdi-help-circle-outline',
      hint: action?.hint ?? null,
      disabled: diceOff.value || !action || !!action.disabled,
      missing: !action,
    };
  }));

  // One after the other (attack, then damage at once): each starts on the sheet the previous one left.
  // The same one again before it is done is a double click: it must not spend the spell twice.
  const running = ref<string[]>([]);
  let queue: Promise<unknown> = Promise.resolve();
  async function run(index: number, e?: MouseEvent | KeyboardEvent): Promise<void> {
    const pin = pins.value[index];
    if (!pin || running.value.includes(pin.id) || items.value[index]?.disabled) return;
    const before = queue;
    const owner = characterId.value;
    const turn = (async () => {
      await before;
      // Another character selected meanwhile, or nothing left to spend.
      if (characterId.value === owner && !items.value.find((i) => i.id === pin.id)?.disabled) await start(pin, e);
    })();
    queue = turn.catch(() => {});
    running.value.push(pin.id);
    try { await turn; } finally { running.value = running.value.filter((id) => id !== pin.id); }
  }
  async function start(pin: QuickActionDto, e?: MouseEvent | KeyboardEvent): Promise<void> {
    if (!campaignId.value) return;
    if (pin.formula) {
      // As from the sheet: the GM's rolls are secret.
      await chat.sendMessage(`${isMJ.value ? '/sr' : '/r'} ${pin.formula} [${pin.label}]`, campaignId.value, characterId.value);
    } else {
      await actions.value.find((a) => a.key === pin.actionKey)?.run(e);
    }
  }

  // ---- Arranging the bar (each throws when the server refuses) ----
  const saving = ref(false);
  async function save(list: SaveQuickActionDto[]): Promise<void> {
    if (!characterId.value || !campaignId.value || !loaded.value || saving.value) return;
    saving.value = true;
    try { await store.save(characterId.value, campaignId.value, list); } finally { saving.value = false; }
  }
  const full = computed(() => pins.value.length >= MAX_QUICK_ACTIONS);
  function isPinned(key: string): boolean { return pins.value.some((p) => p.actionKey === key); }
  async function toggle(key: string): Promise<void> {
    if (isPinned(key)) return save(pins.value.filter((p) => p.actionKey !== key));
    const action = actions.value.find((a) => a.key === key);
    if (action && !full.value) await save([...pins.value, { actionKey: key, label: action.label.slice(0, 60) }]);
  }
  function addFree(label: string, formula: string): Promise<void> { return save([...pins.value, { label, formula }]); }
  function remove(id: string): Promise<void> { return save(pins.value.filter((p) => p.id !== id)); }
  async function move(index: number, step: -1 | 1): Promise<void> {
    const list = [...pins.value];
    const [pin] = list.splice(index, 1);
    if (!pin || index + step < 0 || index + step > list.length) return;
    list.splice(index + step, 0, pin);
    await save(list);
  }

  return {
    isMJ, characterId, characterName, sheetProps, actions, setActions, items, loaded, running, run, diceOff,
    saving, full, isPinned, toggle, addFree, remove, move,
  };
}

export type QuickActions = ReturnType<typeof createQuickActions>;
const key: InjectionKey<QuickActions> = Symbol('quickActions');

/** Called by the game page. */
export function useQuickActions(options: Options): QuickActions {
  const state = createQuickActions(options);
  provide(key, state);
  return state;
}

/** Null outside of the game page (Characters page, phone companion): the sheet then offers no shortcut. */
export function injectQuickActions(): QuickActions | null {
  return inject(key, null);
}
