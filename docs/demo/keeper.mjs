// Keeps tables ready on a demo instance: looks at what is left every few seconds and prepares what is missing, one at a time.
// Runs next to the API (docker-compose.demo.yml). The API deletes the tables, this only makes them.
import { Client } from './seed.mjs';
import { prepareTable } from './table.mjs';

const API = process.env.DEMO_API ?? 'http://localhost:5098/api';
const PASSWORD = process.env.DEMO_ADMIN_PASSWORD;
const TARGET = { fr: Number(process.env.DEMO_READY_FR ?? 5), en: Number(process.env.DEMO_READY_EN ?? 5) };
const LOOK_EVERY = 3_000;
const RETRY = [5_000, 15_000, 60_000];
if (!PASSWORD) { console.error('DEMO_ADMIN_PASSWORD is missing.'); process.exit(1); }

const log = (text) => console.log(`${new Date().toISOString()} ${text}`);
let stopping = false;
let wake = () => {};
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => { stopping = true; wake(); });
const sleep = (ms) => new Promise((resolve) => { const timer = setTimeout(resolve, ms); wake = () => { clearTimeout(timer); resolve(); }; });

/** The administrator of the demo; creates the account on a new database. */
async function signIn() {
  const guest = new Client(API, 'en');
  if ((await guest.get('/auth/bootstrap/status')).needed) {
    await guest.post('/auth/bootstrap', { token: process.env.BOOTSTRAP_TOKEN ?? '', pseudo: 'admin', password: PASSWORD, firstName: 'Demo', lastName: 'Admin', email: 'admin@example.org' });
    log('administrator account created');
  }
  return guest.login('admin', PASSWORD);
}

/** The language that misses the most tables, null when both have enough. */
function mostWanted(ready) {
  const [lang, missing] = Object.keys(TARGET).map((l) => [l, TARGET[l] - (ready[l] ?? 0)]).sort((a, b) => b[1] - a[1])[0];
  return missing > 0 ? lang : null;
}

let admin = null;
let failures = 0;
while (!stopping) {
  try {
    admin ??= await signIn();
    const pool = await admin.get('/demo/tables');
    const lang = mostWanted(pool.ready);
    if (lang) {
      const start = Date.now();
      await prepareTable(admin, lang);
      log(`table ready (${lang}) in ${((Date.now() - start) / 1000).toFixed(1)} s; ${pool.open} of ${pool.max} in use`);
    } else await sleep(LOOK_EVERY);
    failures = 0;
  } catch (e) {
    // API restarting, session over, disk full: sign in again later. The API deletes a table left half made.
    admin = null;
    log(`failed: ${e.message}`);
    await sleep(RETRY[Math.min(failures++, RETRY.length - 1)]);
  }
}
