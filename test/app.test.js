'use strict';
// End-to-end tests: node --test (uses a throwaway database).
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-test-'));
process.env.DB_FILE = path.join(dir, 'test.db');
const app = require('../server');
let server; let base;
before(() => new Promise((r) => { server = app.listen(0, () => { base = `http://localhost:${server.address().port}`; r(); }); }));
after(() => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

function client() {
  let cookie = '';
  async function req(p, opts = {}) {
    const res = await fetch(base + p, { redirect: 'manual', ...opts, headers: { cookie, ...(opts.headers || {}) } });
    const set = res.headers.getSetCookie();
    if (set.length) cookie = set.map((c) => c.split(';')[0]).join('; ');
    return res;
  }
  async function csrf(p) { const html = await (await req(p)).text(); return html.match(/name="_csrf" value="([^"]+)"/)[1]; }
  async function post(p, data, from = p) {
    const body = new URLSearchParams({ _csrf: await csrf(from), ...data });
    return req(p, { method: 'POST', body, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  }
  return { req, post };
}
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function nextWeekday(target, minAhead = 1) {
  const d = new Date(); d.setDate(d.getDate() + minAhead);
  while (d.getDay() !== target) d.setDate(d.getDate() + 1);
  return iso(d);
}

test('public pages render', async () => {
  const c = client();
  for (const p of ['/', '/rooms', '/rooms/dune', '/stay', '/about', '/contact', '/login', '/signup']) assert.strictEqual((await c.req(p)).status, 200, p);
  assert.strictEqual((await c.req('/missing')).status, 404);
});

test('account pages require sign-in, POST needs CSRF', async () => {
  const c = client();
  assert.strictEqual((await c.req('/account')).status, 302);
  const res = await c.req('/contact', { method: 'POST', body: 'name=x', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  assert.strictEqual(res.status, 403);
});

test('sign-up and sign-in', async () => {
  const c = client();
  assert.strictEqual((await c.post('/signup', { name: 'Test Guest', email: 'guest@example.test', password: 'longpassword' })).status, 302);
  await c.post('/logout', {}, '/account');
  assert.strictEqual((await c.post('/login', { email: 'guest@example.test', password: 'nope-nope' })).status, 401);
  assert.strictEqual((await c.post('/login', { email: 'guest@example.test', password: 'longpassword' })).status, 302);
});

const plus = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };

test('availability search prices weekends and validates dates', async () => {
  const c = client();
  const ok = await (await c.req(`/stay?check_in=${plus(40)}&check_out=${plus(43)}&guests=2`)).text();
  assert.match(ok, /3 nights/);
  assert.match(ok, /Dune Room/);
  assert.strictEqual((await c.req(`/stay?check_in=${plus(43)}&check_out=${plus(40)}&guests=2`)).status, 422);
});

test('booking a stay and running out of rooms', async () => {
  const c = client();
  await c.post('/signup', { name: 'Traveller', email: 'trav@example.test', password: 'longpassword' });
  const stay = { check_in: plus(100), check_out: plus(102), guests: '2', policy: '1' };
  const from = `/book?room=loft&check_in=${stay.check_in}&check_out=${stay.check_out}&guests=2`;
  // The Sail Loft has 2 suites: two bookings succeed, the third is refused.
  for (let i = 0; i < 2; i++) {
    const res = await c.post('/book', { ...stay, room: 'loft' }, from);
    assert.strictEqual(res.status, 302);
    assert.match(res.headers.get('location'), /^\/stays\/SH-[0-9A-F]{6}$/);
  }
  assert.strictEqual((await c.post('/book', { ...stay, room: 'loft' }, from)).status, 422);
  // Too many guests for the room is refused too.
  assert.strictEqual((await c.post('/book', { ...stay, room: 'dune', guests: '4' }, from)).status, 422);
});
