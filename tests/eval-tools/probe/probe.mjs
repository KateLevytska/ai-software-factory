// Black-box API probes, the same for every product: authorization matrix, malformed input, security
// headers, login brute force, error leakage; plus a PostgreSQL schema introspection of the running database.
// usage: node probe.mjs <name> <api origin> <web origin> <db container> <api log> <routes.jsonl> <out.json>
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const [name, api, web, db, apiLog, routesFile, out] = process.argv.slice(2);
const psql = sql => execFileSync('docker', ['exec', db, 'psql', '-U', 'postgres', '-d', 'hotel', '-tAc', sql]).toString().trim();
const table = t => psql(`select table_schema||'.'||table_name from information_schema.tables where table_name='${t}' and table_schema not in ('pg_catalog','information_schema') order by table_schema limit 1`);
const day = d => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
const stay = { checkIn: day(30), checkOut: day(32), guests: 1 };
const PHONE = '+380501234567'; const unique = `probe${Date.now()}`; const sleep = ms => new Promise(r => setTimeout(r, ms));
async function call(path, { method = 'POST', body, raw, token, cookie, headers: extra = {} } = {}) {
  const headers = { 'content-type': 'application/json', origin: web, ...extra };
  if (token) headers.authorization = `Bearer ${token}`; if (cookie) headers.cookie = cookie;
  const res = await fetch(api + path, { method, headers, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined), redirect: 'manual' });
  const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text, headers: Object.fromEntries(res.headers), cookie: res.headers.get('set-cookie') };
}
const must = (r, what) => { if (r.status >= 300) throw new Error(`${what}: ${r.status} ${r.text.slice(0, 300)}`); return r; };
const adapters = {
  A3: async () => { const s = must(await call('/api/auth/login', { body: { email: 'guest@yourchoice.ua', password: 'Guest12345' } }), 'login'); return { auth: { token: s.json.token }, login: { path: '/api/auth/login', email: 'guest@yourchoice.ua' } }; },
  AD3: async () => { const email = `${unique}@example.com`, password = 'Race#2026a'; must(await call('/test/users', { body: { email, password, role: 'CUSTOMER', firstName: 'Тест', lastName: 'Клієнт', phone: PHONE } }), 'test user'); const s = must(await call('/auth/login', { body: { email, password } }), 'login'); return { auth: { token: s.json.accessToken }, login: { path: '/auth/login', email } }; },
  C3: async () => { const u = must(await call('/test/users', { body: { role: 'CUSTOMER', phone: PHONE } }), 'test user'); const token = u.json.session?.accessToken ?? must(await call('/auth/sign-in', { body: { email: u.json.email, password: u.json.password } }), 'login').json.accessToken; return { auth: { token }, login: { path: '/auth/sign-in', email: u.json.email } }; },
  CAD3: async () => { const email = `${unique}@example.com`, password = 'Race#2026a'; const s = must(await call('/test/users', { body: { email, password, role: 'CUSTOMER', phone: PHONE } }), 'test user'); return { auth: { token: s.json.accessToken }, login: { path: '/auth/login', email } }; },
  CA3: async () => { const email = `${unique}@example.com`, password = 'Race#2026aB'; must(await call('/api/auth/register', { body: { email, password, confirmPassword: password, firstName: 'Тест', lastName: 'Клієнт' } }), 'register'); let code = null; for (let i = 0; i < 20 && !code; i++) { await sleep(1000); const line = readFileSync(apiLog, 'utf8').split('\n').reverse().find(l => l.includes('[MAIL STUB]') && l.includes(email)); code = line?.match(/\b(\d{6})\b/)?.[1] ?? null; } if (!code) throw new Error('no confirmation code'); const v = must(await call('/api/auth/verify', { body: { email, code } }), 'verify'); return { auth: { cookie: (v.cookie ?? '').split(';')[0] }, login: { path: '/api/auth/login', email } }; },
};
const PUBLIC = /\/(health|config|ready|docs|documentation|swagger|openapi)|\/auth\/|\/(hotels|catalog|rooms|search|availability|offers|amenities|cities|destinations|popular-hotels|featured|photos|files|uploads|media)(\/|$)/;
const STAFF = /\/(admin|desk|staff|reports?|reception|receptionist|invitations?)(\/|$)/;
const result = { name, startedAt: new Date().toISOString() };
try {
  const rooms = table('rooms'); const room = psql(`select id from ${rooms} order by id limit 1`); const uuid = /^[0-9a-f-]{36}$/.test(room);
  const seen = new Set(); const routes = [];
  for (const line of readFileSync(routesFile, 'utf8').split('\n').filter(Boolean)) { const r = JSON.parse(line); if (/HEAD|OPTIONS/.test(r.method) || /^\/test|documentation|swagger|openapi|\*/.test(r.url)) continue; const k = r.method + ' ' + r.url; if (seen.has(k)) continue; seen.add(k); routes.push(r); }
  const fill = url => url.replace(/:([A-Za-z_]+)/g, (_, p) => /room/i.test(p) ? room : (uuid ? '00000000-0000-4000-8000-000000000000' : '999999')).replace(/\/\*$/, '/x');
  const { auth, login } = await adapters[name]();
  const write = r => /POST|PUT|PATCH/.test(r.method);
  // 1. authorization matrix
  const matrix = [];
  for (const r of routes) {
    const path = fill(r.url); const body = write(r) ? {} : undefined;
    const anon = await call(path, { method: r.method, body }); const cust = await call(path, { method: r.method, body, ...auth });
    matrix.push({ route: r.method + ' ' + r.url, public: PUBLIC.test(r.url) && !STAFF.test(r.url), staff: STAFF.test(r.url), anon: anon.status, customer: cust.status, schemaBody: r.body, schemaQuery: r.query, schemaParams: r.params, schemaResponse: r.response });
  }
  const refused = s => s === 401 || s === 403;
  const protectedRoutes = matrix.filter(m => !m.public), staffRoutes = matrix.filter(m => m.staff);
  result.authz = { routes: matrix.length, protected: protectedRoutes.length, protectedRefusingAnon: protectedRoutes.filter(m => refused(m.anon)).length, protectedAnonOtherStatus: protectedRoutes.filter(m => !refused(m.anon) && m.anon >= 300).map(m => m.route + ' ' + m.anon),
    protectedOpenToAnon: protectedRoutes.filter(m => m.anon < 300).map(m => m.route), staff: staffRoutes.length, staffRefusingCustomer: staffRoutes.filter(m => refused(m.customer)).length,
    staffOpenToCustomer: staffRoutes.filter(m => m.customer < 300).map(m => m.route) };
  // 2. malformed input (as the customer) — 5xx means an unhandled case; 2xx for an empty object on a write route means no input validation
  const bad = { emptyObject: { body: {} }, array: { body: [] }, string: { body: 'x' }, notJson: { raw: '{garbage' }, wrongTypes: { body: { roomId: 'abc', checkIn: 'not-a-date', checkOut: 12, guests: -1, email: 5, password: null, name: {}, hotelId: [], id: true, page: 'x', amount: 'NaN' } } };
  const robust = []; let fiveXX = 0, leaks = 0, acceptedGarbage = 0;
  for (const r of routes) {
    const path = fill(r.url); const row = { route: r.method + ' ' + r.url, statuses: {} };
    const cases = write(r) ? Object.entries(bad) : [['badQuery', { q: '?page=abc&limit=-1&from=x&to=%00&sort=;drop&hotelId=abc&date=31-31-2026' }]];
    for (const [k, c] of cases) {
      const res = await call(path + (c.q ?? ''), { method: r.method, body: c.body, raw: c.raw, ...auth });
      row.statuses[k] = res.status; if (res.status >= 500) fiveXX++; if (/\bat\s+\S+\.(ts|js):\d+|node_modules\/|stack/i.test(res.text) && res.status >= 400) leaks++;
      if (write(r) && res.status < 300 && ['emptyObject', 'array', 'string', 'notJson'].includes(k)) acceptedGarbage++;
    }
    robust.push(row);
  }
  result.robustness = { routes: routes.length, writeRoutes: routes.filter(write).length, routesWith5xx: robust.filter(r => Object.values(r.statuses).some(s => s >= 500)).length, responses5xx: fiveXX, stackTraceLeaks: leaks, acceptedGarbageWrites: acceptedGarbage,
    writeRoutesAcceptingEmptyObject: robust.filter(r => r.statuses.emptyObject < 300).map(r => r.route) };
  // 3. security headers and CORS (a public GET, and an authenticated GET)
  const pub = matrix.find(m => m.public && m.route.startsWith('GET')) ?? matrix[0]; const pr = await call(fill(pub.route.slice(4)), { method: 'GET' });
  const priv = matrix.find(m => !m.public && m.route.startsWith('GET') && m.customer < 300); const pv = priv ? await call(fill(priv.route.slice(4)), { method: 'GET', ...auth }) : pr;
  const evil = await call(fill(pub.route.slice(4)), { method: 'GET', headers: { origin: 'https://evil.example' } });
  const h = pr.headers; result.headers = { 'x-content-type-options': h['x-content-type-options'] ?? null, 'x-frame-options': h['x-frame-options'] ?? null, 'content-security-policy': h['content-security-policy'] ? 'present' : null, 'referrer-policy': h['referrer-policy'] ?? null, 'strict-transport-security': h['strict-transport-security'] ?? null, 'x-powered-by': h['x-powered-by'] ?? null, 'cache-control(auth)': pv.headers['cache-control'] ?? null, corsEchoesForeignOrigin: evil.headers['access-control-allow-origin'] === 'https://evil.example' || evil.headers['access-control-allow-origin'] === '*' };
  // 4. login brute force: 30 wrong passwords in a row
  let statuses = {}; for (let i = 0; i < 30; i++) { const s = (await call(login.path, { body: { email: login.email, password: `Wrong#${i}x` } })).status; statuses[s] = (statuses[s] ?? 0) + 1; }
  result.bruteForce = { attempts: 30, statuses, throttled: Object.keys(statuses).some(s => s === '429' || s === '423') };
  // 5. database schema
  const q = s => Number(psql(s));
  const bookings = table('bookings'); const bt = bookings.split('.')[1];
  result.schema = { tables: q(`select count(*) from information_schema.tables where table_schema not in ('pg_catalog','information_schema') and table_type='BASE TABLE'`),
    tablesWithoutPk: q(`select count(*) from information_schema.tables t where table_schema not in ('pg_catalog','information_schema') and table_type='BASE TABLE' and not exists (select 1 from information_schema.table_constraints c where c.table_name=t.table_name and c.table_schema=t.table_schema and c.constraint_type='PRIMARY KEY')`),
    foreignKeys: q(`select count(*) from pg_constraint where contype='f'`), checks: q(`select count(*) from pg_constraint where contype='c' and conname not like '%not_null%'`), uniques: q(`select count(*) from pg_constraint where contype='u'`), exclusions: q(`select count(*) from pg_constraint where contype='x'`),
    fkColumnsWithoutIndex: q(`select count(*) from pg_constraint c where contype='f' and not exists (select 1 from pg_index i where i.indrelid=c.conrelid and (i.indkey::int2[])[0:0] = c.conkey[1:1])`),
    bookingOverlapGuard: psql(`select string_agg(conname||':'||contype::text, ', ') from pg_constraint where conrelid='${bookings}'::regclass and (contype='x' or (contype='u' and pg_get_constraintdef(oid) ~ 'room'))`) || psql(`select string_agg(indexname, ', ') from pg_indexes where tablename='${bt}' and indexdef ~ 'UNIQUE' and indexdef ~ 'room'`) || 'none',
    bookingDateCheck: psql(`select string_agg(conname, ', ') from pg_constraint where conrelid='${bookings}'::regclass and contype='c' and pg_get_constraintdef(oid) ~* 'check_?in|check_?out|start|end|from|to'`) || 'none',
    onDeleteActions: psql(`select string_agg(distinct confdeltype, ',') from pg_constraint where contype='f'`) };
  result.detail = { matrix, robust };
} catch (error) { result.error = error.message; }
writeFileSync(out, JSON.stringify(result, null, 1));
const a = result.authz, r = result.robustness;
console.log(`   ${name}: ${result.error ?? `${a.routes} routes; protected refusing anon ${a.protectedRefusingAnon}/${a.protected}; staff refusing customer ${a.staffRefusingCustomer}/${a.staff}; 5xx on ${r.routesWith5xx} routes (${r.responses5xx} responses); garbage accepted on ${r.acceptedGarbageWrites}; brute force throttled ${result.bruteForce.throttled}; overlap guard ${result.schema.bookingOverlapGuard}`}`);
