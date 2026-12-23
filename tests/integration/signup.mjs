// Open registration: the admin's switch, the mail with its link, the account, and what must not leak.
//
// Runs after services.mjs on the same backend, whose mails must go to this script:
//   Smtp__Host=127.0.0.1 Smtp__Port=2525 Smtp__UseSsl=false Smtp__Username= RateLimits__SignupPerHour=12
// (nothing listens on 2525 during the other suites: their mails fail, as they expect).
import net from 'node:net';

const BASE = process.env.NOCTARIS_API ?? 'http://localhost:5099/api';
const SMTP_PORT = Number(process.env.NOCTARIS_SMTP_PORT ?? 2525);
const PER_HOUR = Number(process.env.NOCTARIS_SIGNUP_PER_HOUR ?? 12);
const PWD = 'Test-Password-123!';
const run = Date.now().toString(36);
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function http(method, path, token, body, lang = 'fr-FR') {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'Accept-Language': lang, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => null) };
}
async function must(method, path, token, body) {
  let r = await http(method, path, token, body);
  while (r.status === 429) { console.log(`  (${path} rate limited, waiting 20s)`); await sleep(20000); r = await http(method, path, token, body); }
  if (r.status >= 300) throw new Error(`${method} ${path} -> ${r.status} ${JSON.stringify(r.data)}`);
  return r.data;
}

// ---------- a mail server that keeps what it receives ----------
const inbox = [];
function decode(raw) {
  const [head, ...rest] = raw.split('\r\n\r\n');
  const body = rest.join('\r\n\r\n');
  const encoding = /content-transfer-encoding:\s*(\S+)/i.exec(head)?.[1].toLowerCase();
  if (encoding === 'base64') return Buffer.from(body, 'base64').toString('utf8');
  if (encoding === 'quoted-printable') {
    const bytes = body.replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
    return Buffer.from(bytes, 'latin1').toString('utf8');
  }
  return Buffer.from(body, 'latin1').toString('utf8');
}
const smtp = net.createServer((socket) => {
  socket.setEncoding('latin1');
  socket.on('error', () => {});
  let buffer = '', data = false, to = null;
  socket.write('220 test\r\n');
  socket.on('data', (chunk) => {
    buffer += chunk;
    for (;;) {
      const end = data ? buffer.indexOf('\r\n.\r\n') : buffer.indexOf('\r\n');
      if (end < 0) return;
      const part = buffer.slice(0, end);
      buffer = buffer.slice(end + (data ? 5 : 2));
      if (data) {
        inbox.push({ to, html: decode(part.replace(/\r\n\.\./g, '\r\n.')) });
        data = false;
        socket.write('250 kept\r\n');
      } else if (/^RCPT TO:/i.test(part)) { to = /<(.*)>/.exec(part)[1]; socket.write('250 ok\r\n'); }
      else if (/^DATA/i.test(part)) { data = true; socket.write('354 go\r\n'); }
      else if (/^QUIT/i.test(part)) { socket.end('221 bye\r\n'); return; }
      else socket.write('250 ok\r\n');
    }
  });
});
const listen = () => new Promise((resolve, reject) => { smtp.once('error', reject); smtp.listen(SMTP_PORT, '127.0.0.1', resolve); });
const mailsTo = (email) => inbox.filter((m) => m.to === email);
const linkOf = (mail) => /href="([^"]*\/register\?[^"]*)"/.exec(mail?.html ?? '')?.[1].replaceAll('&amp;', '&');
const paramOf = (link, name) => new URLSearchParams(link?.split('?')[1]).get(name);

let asked = 0;
const ask = (email, extra = {}, lang) => { asked++; return http('POST', '/auth/signup', null, { email, ...extra }, lang); };

// ---------- setup ----------
const admin = await must('POST', '/auth/login', null, { pseudo: 'admin', password: PWD });
// An address that already has an account (the first admin may have none).
const taken = `su-taken-${run}@test.local`;
await must('POST', '/auth/register', admin.token, {
  pseudo: `su-taken-${run}`, password: PWD, firstName: 'T', lastName: 'T', email: taken,
  roles: [{ id: '33333333-3333-3333-3333-333333333333', name: 'Player' }],
});

// ---------- closed by default ----------
const before = await must('GET', '/admin/settings', admin.token);
check('Settings: closed by default, mail server known', before.openRegistration === false && before.mailConfigured === true, JSON.stringify(before));
check('Settings: refused without an account (401)', (await http('GET', '/admin/settings')).status === 401);
check('Status: closed, readable without an account', (await must('GET', '/auth/signup/status')).open === false);
const fresh = `su-${run}@test.local`;
check('Closed: a request is refused (403)', (await ask(fresh)).status === 403);
const closedEn = await ask(fresh, {}, 'en-US');
check('Closed: said in English', closedEn.data?.message === 'Open registration is turned off on this instance.', JSON.stringify(closedEn.data));

await must('PUT', '/admin/settings', admin.token, { openRegistration: true });
check('Status: open once the admin turned it on', (await must('GET', '/auth/signup/status')).open === true);

// ---------- the mail server is down ----------
const down = await ask(fresh);
check('Mail server down: said (502), known address or not', down.status === 502 && (await ask(taken)).status === 502, `${down.status}`);

await listen();

// ---------- a new address ----------
check('Bad address refused (400)', (await ask('not-an-address')).status === 400);
const first = await ask(`  ${fresh.toUpperCase()} `, { campaignToken: 'camp/42&x=1' });
check('New address: accepted, and possible right after a failed mail', first.status === 200, JSON.stringify(first.data));
const mail = mailsTo(fresh)[0];
const link = linkOf(mail);
check('New address: one mail with the sign-up link', mailsTo(fresh).length === 1 && !!paramOf(link, 'token'), link ?? 'no link');
check('New address: the campaign invitation stays in the link, escaped', paramOf(link, 'campaign') === 'camp/42&x=1', link);
check('New address: mail in French, nothing left to fill in', mail.html.includes('Créer mon compte') && !mail.html.includes('{{'));
const token = paramOf(link, 'token');

check('Asked again at once: same answer, no second mail', (await ask(fresh)).status === 200 && mailsTo(fresh).length === 1);

// ---------- an address that already has an account ----------
const known = await ask(taken, {}, 'en-US');
const knownMail = mailsTo(taken)[0];
const other = await ask(`su-en-${run}@test.local`, {}, 'en-US');
check('Known address: exactly the answer of a new one', known.status === other.status && JSON.stringify(known.data) === JSON.stringify(other.data), JSON.stringify([known, other]));
check('Known address: its owner reads they have an account, no sign-up link', !!knownMail && knownMail.html.includes('already has one') && !linkOf(knownMail));

// ---------- the link ----------
const verified = await must('GET', `/auth/invitation/check?token=${encodeURIComponent(token)}`);
check('Link: valid, address already known', verified.valid === true && verified.hasEmail === true, JSON.stringify(verified));
const listed = await must('GET', '/admin/invitations', admin.token);
check('Admin: visitors\' links are not mixed with the invitations', !listed.some((i) => i.email === fresh));

await must('PUT', '/admin/settings', admin.token, { openRegistration: false });
const form = { token, pseudo: `su-new-${run}`, firstName: 'New', lastName: 'Comer', password: PWD, email: 'someone-else@test.local' };
check('Closed meanwhile: the link no longer works', (await must('GET', `/auth/invitation/check?token=${encodeURIComponent(token)}`)).valid === false
  && (await http('POST', '/auth/register/invitation', null, form)).status === 400);
await must('PUT', '/admin/settings', admin.token, { openRegistration: true });

check('Account created', (await http('POST', '/auth/register/invitation', null, form)).status === 200);
check('Link used once', (await http('POST', '/auth/register/invitation', null, { ...form, pseudo: `${form.pseudo}-2` })).status === 400);
const me = await must('POST', '/auth/login', null, { pseudo: form.pseudo, password: PWD });
check('Account: the verified address, not the one of the form', me.user.email === fresh, me.user.email);
check('Account: plain Player', me.user.roles.length === 1 && me.user.roles[0].name === 'Player', JSON.stringify(me.user.roles));
check('Player: no access to the settings (403)', (await http('GET', '/admin/settings', me.token)).status === 403
  && (await http('PUT', '/admin/settings', me.token, { openRegistration: true })).status === 403);
const own = await http('POST', '/world', me.token, { name: `su-${run}`, description: 'd', owner: { id: me.user.id } });
check('Player: can create a world', own.status === 200, `${own.status}`);
if (own.data?.id) await must('DELETE', `/world/${own.data.id}`, me.token);

// ---------- limit per visitor ----------
while (asked < PER_HOUR) await ask('not-an-address');
check(`Limit: request ${PER_HOUR + 1} of the hour refused (429)`, (await ask(fresh)).status === 429);

await must('PUT', '/admin/settings', admin.token, { openRegistration: false });
smtp.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
