import { defineBoot } from '#q-app';
import { RealtimeClient } from 'src/realtime/RealtimeClient';

export type { PingKind } from 'src/realtime/events/live';

export const realtime = new RealtimeClient();

// Do not auto-start at app boot to avoid redirect loops when token expires.
// Pages that need realtime should call `await realtime.start()` explicitly (e.g., GamePage).
export default defineBoot(() => {
  // no-op
});
