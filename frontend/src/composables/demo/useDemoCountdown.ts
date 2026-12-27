import { computed, onBeforeUnmount, ref } from 'vue';
import { api } from 'src/boot/axios';
import { demoTable, endDemo } from 'src/plugin/demoSession';

const ALIVE_EVERY = 60_000;

/** Time left at the visitor's table ("2:41", in hours and minutes). Leaves the table when it reaches zero. */
export function useDemoCountdown() {
  const now = ref(Date.now());
  const timer = setInterval(() => {
    now.value = Date.now();
    if (demoTable.value && demoTable.value.endsAt <= now.value) endDemo();
  }, 1000);
  // The server gives back a table whose pages are all closed. A miss does not matter: the next one follows.
  const alive = () => { api.post('demo/alive').catch(() => undefined); };
  alive();
  const aliveTimer = setInterval(alive, ALIVE_EVERY);
  onBeforeUnmount(() => { clearInterval(timer); clearInterval(aliveTimer); });

  const minutesLeft = computed(() => Math.max(0, Math.ceil(((demoTable.value?.endsAt ?? 0) - now.value) / 60_000)));
  const timeLeft = computed(() => `${Math.floor(minutesLeft.value / 60)}:${String(minutesLeft.value % 60).padStart(2, '0')}`);
  return { minutesLeft, timeLeft };
}
