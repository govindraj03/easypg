import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server/app.js';
import { SLOTS, indiaDate } from '../shared/options.js';

let base, server, dir, app;
before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'eazypg-'));
  app = createApp({ dataDir: dir });
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://localhost:${server.address().port}`;
});
after(() => { server.close(); app.locals.db.close(); rmSync(dir, { recursive: true }); });

function client() {
  let cookie = '';
  return async (method, path, body) => {
    const raw = Buffer.isBuffer(body);
    const res = await fetch(`${base}/api${path}`, {
      method, body: raw ? body : body && JSON.stringify(body),
      headers: { cookie, ...(body && { 'Content-Type': raw ? 'image/png' : 'application/json' }) },
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: res.status, body: await res.json(), set };
  };
}
const person = (n) => ({ name: `Person ${n}`, email: `p${n}@example.com`, phone: '98765 4321' + n, password: 'long enough' });
const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(20)]);
const pg = (photo) => ({
  name: 'Test House', city: 'Pune', area: 'Baner', who: 'anyone', double: 9000, deposit_months: 2,
  about: 'A plain, clean house used for checking the site.', amenities: ['Wi-Fi'], photos: [photo],
});

test('search filters by city, budget, sharing and who', async () => {
  const call = client();
  const all = (await call('GET', '/listings')).body;
  assert.equal(all.length, 12);
  const pune = (await call('GET', '/listings?city=Pune')).body;
  assert.ok(pune.length && pune.every((l) => l.city === 'Pune'));
  const triple = (await call('GET', '/listings?sharing=triple&max=8000&sort=low')).body;
  assert.ok(triple.length && triple.every((l) => l.rents.triple <= 8000));
  assert.deepEqual(triple.map((l) => l.rents.triple), triple.map((l) => l.rents.triple).toSorted((a, b) => a - b));
  const men = (await call('GET', '/listings?who=men')).body;
  assert.ok(men.every((l) => l.who !== 'women'));
  assert.equal((await call('GET', '/listings?q=%25')).body.length, 0);
  assert.equal((await call('GET', '/listings?sharing=__proto__')).status, 200);
  assert.ok(all.every((l) => !('owner_id' in l)));
});

test('accounts: sign up, wrong password, sign out', async () => {
  const call = client();
  const made = await call('POST', '/signup', person(1));
  assert.equal(made.status, 201);
  assert.match(made.set, /HttpOnly/);
  assert.equal(made.body.password, undefined);
  assert.equal((await call('POST', '/signup', person(1))).status, 409);
  assert.equal((await call('POST', '/logout')).status, 200);
  assert.equal((await call('GET', '/account')).status, 401);
  assert.equal((await call('POST', '/login', { ...person(1), password: 'nope nope' })).status, 401);
  assert.equal((await call('POST', '/login', { email: 'samples@eazypg.invalid', password: 'disabled' })).status, 401);
  assert.equal((await call('POST', '/login', person(1))).status, 200);
});

test('a listing goes live, gets a visit, and the owner confirms it', async () => {
  const owner = client(), guest = client(), stranger = client();
  await owner('POST', '/signup', person(2));
  await guest('POST', '/signup', person(3));
  await stranger('POST', '/signup', person(4));

  assert.equal((await owner('POST', '/uploads', Buffer.from('<svg onload=alert(1)>'))).status, 400);
  const { url } = (await owner('POST', '/uploads', png)).body;
  assert.equal((await owner('POST', '/listings', { ...pg(url), photos: ['https://evil.example/x.jpg'] })).status, 400);
  assert.equal((await owner('POST', '/listings', { ...pg(url), double: null })).status, 400);
  const { id } = (await owner('POST', '/listings', pg(url))).body;

  const visit = { listing_id: id, date: indiaDate(3), slot: SLOTS[0], sharing: 'double' };
  assert.equal((await client()('POST', '/visits', visit)).status, 401);
  assert.equal((await owner('POST', '/visits', visit)).status, 400);
  assert.equal((await guest('POST', '/visits', { ...visit, date: indiaDate(-1) })).status, 400);
  assert.equal((await guest('POST', '/visits', { ...visit, sharing: 'single' })).status, 400);
  const v = (await guest('POST', '/visits', visit)).body;
  assert.equal((await guest('POST', '/visits', visit)).status, 409);

  assert.equal((await guest('GET', '/account')).body.visits[0].phone, null);
  assert.equal((await stranger('PATCH', `/visits/${v.id}`, { status: 'confirmed' })).status, 404);
  assert.equal((await guest('PATCH', `/visits/${v.id}`, { status: 'confirmed' })).status, 409);
  assert.equal((await owner('GET', '/account')).body.requests[0].guest, 'Person 3');
  assert.equal((await owner('PATCH', `/visits/${v.id}`, { status: 'confirmed' })).status, 200);
  assert.equal((await guest('GET', '/account')).body.visits[0].phone, '9876543212');
  assert.equal((await guest('PATCH', `/visits/${v.id}`, { status: 'cancelled' })).status, 200);
  assert.equal((await owner('PATCH', `/visits/${v.id}`, { status: 'confirmed' })).status, 409);

  assert.equal((await stranger('PUT', `/listings/${id}`, pg(url))).status, 403);
  assert.equal((await owner('PUT', `/listings/${id}`, { ...pg(url), name: 'Renamed' })).status, 200);
  assert.equal((await guest('PUT', `/saved/${id}`)).status, 200);
  assert.equal((await guest('GET', '/account')).body.saved[0].name, 'Renamed');
  assert.equal((await owner('PATCH', `/listings/${id}`, { paused: true })).status, 200);
  assert.equal((await guest('GET', `/listings/${id}`)).status, 404);
  assert.equal((await owner('GET', `/listings/${id}`)).status, 200);
});
