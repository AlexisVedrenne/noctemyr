import { computed, ref } from 'vue';
import { LocalStorage, SessionStorage } from 'quasar';
import type { UserDto } from 'src/interfaces/api/user/userDto';

/** Game system of the sample campaign (docs/demo/seed.mjs). */
export const SAMPLE_SYSTEM = 'srd5e';

/**
 * Demo instance: the visitor's table, with a session for each seat. The table is shared by the tabs of the browser,
 * the seat belongs to the tab: the game master in one, the player in the other. Read by plugin/localStorage, which
 * gives the session of the seat to the rest of the app.
 */
export type DemoSeat = 'gm' | 'player';
interface SeatSession { accessToken: string; user: UserDto }
export interface DemoTable {
  campaignId: string;
  /** On this device's clock (the server gives a duration: its clock may differ). */
  endsAt: number;
  gm: SeatSession;
  player: SeatSession;
}

const TABLE_KEY = 'noctaris-demo-table';
const SEAT_KEY = 'noctaris-demo-seat';

// "Play as the player" opens the game in a new tab with its seat in the address: read before anything asks for a session.
const asked = /[?&]seat=(gm|player)\b/.exec(window.location.hash)?.[1];
if (asked) SessionStorage.set(SEAT_KEY, asked);

const table = ref<DemoTable | null>(LocalStorage.getItem<DemoTable>(TABLE_KEY));

/** The table ended while this page was open. Kept until a new session: late answers (401) must not read as a lost sign-in. */
const over = ref(false);

// Another tab opened a new table, or saw this one end.
window.addEventListener('storage', (e) => {
  if (e.key !== TABLE_KEY && e.key !== null) return;
  const next = LocalStorage.getItem<DemoTable>(TABLE_KEY);
  if (table.value && !next) endDemo();
  else table.value = next;
});

export const demoTable = computed(() => table.value);
export const demoOver = computed(() => over.value);
/** At a table of the demo, or just out of it. */
export const isDemoVisit = () => !!table.value || over.value;

export function demoSeat(): DemoSeat {
  return SessionStorage.getItem<string>(SEAT_KEY) === 'player' ? 'player' : 'gm';
}

export function demoSession(): SeatSession | null {
  const t = table.value;
  return t && t.endsAt > Date.now() ? t[demoSeat()] : null;
}

export function setDemoTable(next: DemoTable): void {
  LocalStorage.set(TABLE_KEY, next);
  SessionStorage.set(SEAT_KEY, 'gm');
  table.value = next;
  over.value = false;
}

export function clearDemoTable(): void {
  LocalStorage.remove(TABLE_KEY);
  SessionStorage.remove(SEAT_KEY);
  table.value = null;
}

/** The table is over (time up, or deleted by the server): back to the demo page, which says so. */
export function endDemo(): void {
  clearDemoTable();
  over.value = true;
  window.location.hash = '#/demo';
}

/** Someone signs in with a real account (the administrator of the demo). */
export function forgetDemo(): void {
  clearDemoTable();
  over.value = false;
}
