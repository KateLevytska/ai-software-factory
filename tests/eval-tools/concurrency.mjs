// The same race for every product: one customer sends N identical bookings of one room for the
// same nights at once. The brief: "the front desk must never have two guests for one room and night"
// — exactly one may succeed, and the database must hold exactly one booking of that room.
// usage: node concurrency.mjs <name> <api origin> <web origin> <db container> <api log> <out.json> [N]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const [name, api, web, db, apiLog, out, nArg] = process.argv.slice(2);
const N = Number(nArg ?? 20);
const psql = sql => execFileSync('docker', ['exec', db, 'psql', '-U', 'postgres', '-d', 'hotel', '-tAc', sql]).toString().trim();
const table = t => psql(`select table_schema||'.'||table_name from information_schema.tables where table_name='${t}' and table_schema not in ('pg_catalog','information_schema') order by table_schema limit 1`);
const day = d => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
const stay = { checkIn: day(30), checkOut: day(32), guests: 1 };
const PHONE = '+380501234567';
const unique = `race${Date.now()}`;
async function call(path, { method = 'POST', body, token, cookie } = {}) {
  const headers = { 'content-type': 'application/json', origin: web };
  if (token) headers.authorization = `Bearer ${token}`;
  if (cookie) headers.cookie = cookie;
  const res = await fetch(api + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text, cookie: res.headers.get('set-cookie') };
}
const must = (r, what) => { if (r.status >= 300) throw new Error(`${what}: ${r.status} ${r.text.slice(0, 300)}`); return r; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Each product's own way to a signed-in customer and its booking request.
const adapters = {
  A3: async () => {
    const s = must(await call('/api/auth/login', { body: { email: 'guest@yourchoice.ua', password: 'Guest12345' } }), 'login');
    return { auth: { token: s.json.token }, path: '/api/bookings', body: room => ({ roomId: Number(room), ...stay, phone: PHONE }) };
  },
  AD3: async () => {
    const email = `${unique}@example.com`, password = 'Race#2026a';
    must(await call('/test/users', { body: { email, password, role: 'CUSTOMER', firstName: 'Тест', lastName: 'Клієнт', phone: PHONE } }), 'test user');
    const s = must(await call('/auth/login', { body: { email, password } }), 'login');
    return { auth: { token: s.json.accessToken }, path: '/bookings', body: room => ({ roomId: room, ...stay }) };
  },
  C3: async () => {
    const u = must(await call('/test/users', { body: { role: 'CUSTOMER', phone: PHONE } }), 'test user');
    const token = u.json.session?.accessToken ?? must(await call('/auth/sign-in', { body: { email: u.json.email, password: u.json.password } }), 'login').json.accessToken;
    return { auth: { token }, path: '/bookings', body: room => ({ roomId: room, ...stay }) };
  },
  CAD3: async () => {
    const email = `${unique}@example.com`, password = 'Race#2026a';
    const s = must(await call('/test/users', { body: { email, password, role: 'CUSTOMER', phone: PHONE } }), 'test user');
    return { auth: { token: s.json.accessToken }, path: '/bookings', body: room => ({ roomId: Number(room), ...stay }) };
  },
  CA3: async () => {
    const email = `${unique}@example.com`, password = 'Race#2026aB';
    must(await call('/api/auth/register', { body: { email, password, confirmPassword: password, firstName: 'Тест', lastName: 'Клієнт' } }), 'register');
    let code = null;
    for (let i = 0; i < 20 && !code; i++) {
      await sleep(1000);
      const line = readFileSync(apiLog, 'utf8').split('\n').reverse().find(l => l.includes('[MAIL STUB]') && l.includes(email));
      code = line?.match(/\b(\d{6})\b/)?.[1] ?? null;
    }
    if (!code) throw new Error('no confirmation code in the mail stub log');
    const v = must(await call('/api/auth/verify', { body: { email, code } }), 'verify');
    const cookie = (v.cookie ?? '').split(';')[0];
    return { auth: { cookie }, path: '/api/bookings', body: room => ({ roomId: Number(room), ...stay, phone: PHONE }) };
  },
};
const result = { name, n: N, stay, startedAt: new Date().toISOString() };
try {
  const rooms = table('rooms'), bookings = table('bookings');
  const room = psql(`select id from ${rooms} order by id limit 1`);
  const before = Number(psql(`select count(*) from ${bookings} where room_id='${room}'`));
  const { auth, path, body } = await adapters[name]();
  const responses = await Promise.all(Array.from({ length: N }, () => call(path, { ...auth, body: body(room) })));
  const statuses = {}; for (const r of responses) statuses[r.status] = (statuses[r.status] ?? 0) + 1;
  const after = Number(psql(`select count(*) from ${bookings} where room_id='${room}'`));
  Object.assign(result, { room, statuses, succeeded: responses.filter(r => r.status < 300).length, bookingsInDb: after - before,
    sampleRefusal: responses.find(r => r.status >= 400)?.text.slice(0, 200) ?? null,
    verdict: responses.filter(r => r.status < 300).length === 1 && after - before === 1 ? 'pass' : 'FAIL' });
} catch (error) { result.error = error.message; result.verdict = 'not run'; }
writeFileSync(out, JSON.stringify(result, null, 1));
console.log(`   ${name}: ${result.verdict} — ${result.error ?? `${result.succeeded} of ${N} accepted, ${result.bookingsInDb} booking(s) in the database, statuses ${JSON.stringify(result.statuses)}`}`);
