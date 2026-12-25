// Marketplace address tests: division, district, upazila, union and village on products.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret-'.repeat(4);

const users = {
  2: { id: 2, name: 'Farmer', email: 'f@x.com', role: 'farmer' },
  3: { id: 3, name: 'Other', email: 'o@x.com', role: 'farmer' },
  4: { id: 4, name: 'Expert', email: 'e@x.com', role: 'agronomist' }
};
const state = { sql: [] };

globalThis.__TEST_CLOUDINARY__ = {
  uploader: {
    upload_stream: (_o, done) => ({ end: () => done(null, { secure_url: 'https://img.test/p.jpg', public_id: 'p1' }) }),
    destroy: async () => {}
  }
};
globalThis.__TEST_POOL__ = {
  execute: async (sql, p = []) => {
    state.sql.push({ sql: sql.replace(/\s+/g, ' ').trim(), p });
    if (sql.startsWith('INSERT')) return [{ insertId: 21 }];
    if (sql.startsWith('UPDATE') || sql.startsWith('DELETE')) return [{ affectedRows: 1 }];
    if (/^\s*SELECT user_id/.test(sql)) return [[{ user_id: 2, image_public_id: 'old' }]];
    if (sql.includes('FROM users WHERE id')) return [[users[p[0]]].filter(Boolean)];
    return [[]];
  },
  query: async () => [[]]
};

let server, port;
before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/products', (await import('../routes/products.js')).default);
  app.use((e, _q, res, _n) => res.status(500).json({ message: e.message }));
  server = app.listen(0);
  port = server.address().port;
});
after(() => server.close());
beforeEach(() => { state.sql = []; });

const token = (id) => jwt.sign({ id }, process.env.JWT_SECRET);
const place = { division: 'Chattagram', district: 'Comilla', upazila: 'Debidwar', union_name: 'Subil', village: 'Test Village' };
const product = { type: 'crop', title: 'Rice', quantity: '50 kg', price: '900', ...place };

async function create(fields, as = 2) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  form.append('image', new Blob([Buffer.from('x')], { type: 'image/jpeg' }), 'p.jpg');
  const res = await fetch(`http://127.0.0.1:${port}/api/products`, { method: 'POST', headers: { authorization: `Bearer ${token(as)}` }, body: form });
  return { status: res.status, body: await res.json() };
}
async function edit(fields, as = 2) {
  const res = await fetch(`http://127.0.0.1:${port}/api/products/5`, {
    method: 'PUT', headers: { 'content-type': 'application/json', authorization: `Bearer ${token(as)}` }, body: JSON.stringify(fields)
  });
  return { status: res.status, body: await res.json() };
}
const list = (query) => fetch(`http://127.0.0.1:${port}/api/products?${new URLSearchParams(query)}`, { headers: { authorization: `Bearer ${token(2)}` } });

test('a product is saved with its division, district, upazila, union and village', async () => {
  const { status, body } = await create(product);
  assert.equal(status, 201);
  assert.deepEqual([body.division, body.district, body.upazila, body.union_name, body.village],
    ['Chattagram', 'Comilla', 'Debidwar', 'Subil', 'Test Village']);
  const insert = state.sql.find((s) => s.sql.startsWith('INSERT INTO products'));
  assert.match(insert.sql, /division,district,upazila,union_name,village/);
  assert.deepEqual(insert.p.slice(4, 9), ['Chattagram', 'Comilla', 'Debidwar', 'Subil', 'Test Village']);
});

test('only the district is required; the other address parts may be empty', async () => {
  const { status, body } = await create({ type: 'crop', title: 'Rice', price: '900', district: 'Dhaka' });
  assert.equal(status, 201);
  assert.equal(body.division, '');
  assert.equal(body.upazila, '');
  assert.equal((await create({ type: 'crop', title: 'Rice', price: '900', division: 'Dhaka' })).status, 400); // no district
});

test('bad address text is refused', async () => {
  assert.equal((await create({ ...product, village: 'x'.repeat(81) })).status, 400);
  assert.equal((await create(product, 4)).status, 403);           // an agronomist cannot sell
  const json = await edit({ ...product, upazila: { a: 1 } });     // not text
  assert.equal(json.status, 400);
});

test('the seller can change the place of a product; others cannot', async () => {
  const ok = await edit({ type: 'crop', title: 'Rice', quantity: '1 ton', price: 900, ...place, upazila: 'Daudkandi', union_name: '', village: '' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.upazila, 'Daudkandi');
  const update = state.sql.find((s) => s.sql.startsWith('UPDATE products'));
  assert.match(update.sql, /division = \?, district = \?, upazila = \?, union_name = \?, village = \?/);
  assert.deepEqual(update.p.slice(3, 8), ['Chattagram', 'Comilla', 'Daudkandi', '', '']);
  assert.equal((await edit(product, 3)).status, 403);
});

test('the list can be filtered by division, district and upazila', async () => {
  assert.equal((await list({ division: 'Chattagram', district: 'Comilla', upazila: 'Debidwar', type: 'crop' })).status, 200);
  const q = state.sql.find((s) => s.sql.includes('FROM products p'));
  assert.match(q.sql, /p\.type=\? AND p\.division=\? AND p\.district=\? AND p\.upazila=\?/);
  assert.deepEqual(q.p, ['crop', 'Chattagram', 'Comilla', 'Debidwar']);
  assert.match(q.sql, /p\.division,p\.district,p\.upazila,p\.union_name,p\.village/);
});

test('with no filter every product is listed, and a filter cannot inject SQL', async () => {
  await list({});
  assert.doesNotMatch(state.sql.find((s) => s.sql.includes('FROM products p')).sql, /WHERE/);
  state.sql = [];
  await list({ district: "x' OR '1'='1" });
  const q = state.sql.find((s) => s.sql.includes('FROM products p'));
  assert.doesNotMatch(q.sql, /OR '1'/);
  assert.deepEqual(q.p, ["x' OR '1'='1"]);
});
