// Prepares one table of a demo instance (Demo:Enabled): four accounts of its own, the sample campaign, then hands it to the API.
import { randomBytes, randomInt } from 'node:crypto';
import { Client, seed } from './seed.mjs';

const PLAYER_ROLE = { id: '33333333-3333-3333-3333-333333333333', name: 'Player' };
/** Only these accounts are deleted by the demo (DemoOptions.EmailDomain). */
const DOMAIN = 'demo.invalid';

/** @param {Client} admin the administrator of the demo instance */
export async function prepareTable(admin, lang) {
  // Pseudos are unique on an instance: a short mark, since people see it.
  const mark = randomInt(36 ** 4).toString(36).padStart(4, '0');
  const users = {};
  for (const [key, name] of [['gm', 'Morgan'], ['theo', 'Theo'], ['nora', 'Nora'], ['sam', 'Sam']]) {
    const pseudo = `${name}-${mark}`;
    // Nobody signs in with it: visitors receive a session, never a password.
    const password = `${randomBytes(24).toString('base64url')}aA1!`;
    await admin.post('/auth/register', { pseudo, password, firstName: name, lastName: '-', email: `${pseudo.toLowerCase()}@${DOMAIN}`, roles: [PLAYER_ROLE] });
    const session = await admin.post('/demo/session', { pseudo });
    users[key] = Object.assign(new Client(admin.base, lang, session.token), { session, id: session.user.id });
  }
  const made = await seed(users, lang, { music: false });
  const accountIds = Object.values(users).map((u) => u.id);
  await admin.post('/demo/tables', { language: lang, campaignId: made.campaign, gameMasterId: users.gm.id, playerId: users.theo.id, accountIds });
  return { ...made, accountIds };
}
