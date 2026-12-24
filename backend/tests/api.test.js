// Run with: npm test
// These tests use a fake database, so they need no MySQL and change no real data.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret-'.repeat(4);

const users = {
  1: { id: 1, name: 'Admin', email: 'a@x.com', role: 'admin' },
  2: { id: 2, name: 'Owner', email: 'o@x.com', role: 'farmer' },
  3: { id: 3, name: 'Other', email: 'p@x.com', role: 'farmer' },
  4: { id: 4, name: 'Expert', email: 'e@x.com', role: 'agronomist' },
  5: { id: 5, name: 'Biz', email: 'b@x.com', role: 'business' }
};
const state = { owner: 2, questionStatus: 'pending', queries: [] };

globalThis.__TEST_POOL__ = {
  execute: async (sql, p = []) => {
    state.queries.push(sql.replace(/\s+/g, ' ').trim());
    if (sql.startsWith('INSERT INTO users')) { state.lastUserInsert = p; return [{ insertId: 9 }]; }
    if (sql.startsWith('UPDATE') || sql.startsWith('DELETE') || sql.startsWith('INSERT')) {
      return [{ affectedRows: p.map(String).includes('99') ? 0 : 1, insertId: 7 }];
    }
    if (sql.includes('FROM users WHERE id')) return [[users[p[0]]].filter(Boolean)];
    if (/^\s*SELECT user_id/.test(sql)) {
      return [p[0] == 99 ? [] : [{ user_id: state.owner, owner: state.owner, status: state.questionStatus, image_public_id: null }]];
    }
    return [[]];
  },
  query: async (sql) => {
    state.queries.push(sql.replace(/\s+/g, ' ').trim());
    if (sql.includes('COUNT')) return [[{ n: 3 }]];
    return [[{ id: 1, crop: 'Tomato', disease: 'Late Blight', confidence: 91, status: 'detected', created_at: '2026-12-23' }]];
  }
};

let server;
let port;

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/posts', (await import('../routes/community.js')).default);
  app.use('/api/products', (await import('../routes/products.js')).default);
  app.use('/api/questions', (await import('../routes/questions.js')).default);
  app.use('/api/admin', (await import('../routes/admin.js')).default);
  app.use('/api/reports', (await import('../routes/reports.js')).default);
  app.use('/api/diseases', (await import('../routes/diseases.js')).default);
  app.use('/api/auth', (await import('../routes/auth.js')).default);
  app.use((e, _q, res, _n) => res.status(500).json({ message: e.message }));
  server = app.listen(0);
  port = server.address().port;
});

after(() => server.close());

const token = (id) => jwt.sign({ id }, process.env.JWT_SECRET);
async function call(method, url, as, body) {
  const res = await fetch(`http://127.0.0.1:${port}${url}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(as ? { authorization: `Bearer ${token(as)}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  return res.status;
}

const product = { type: 'crop', title: 'Rice', quantity: '50 kg', district: 'Dhaka', price: 900 };

// ---- Owners can edit and delete; nobody else can ----
for (const [name, url, body] of [
  ['post', '/api/posts/5', { title: 'T', body: 'B' }],
  ['comment', '/api/posts/5/comments/8', { text: 'hello' }],
  ['product', '/api/products/5', product],
  ['question', '/api/questions/5', { question: 'How do I treat leaf rust?' }]
]) {
  test(`${name}: owner can edit`, async () => assert.equal(await call('PUT', url, 2, body), 200));
  test(`${name}: another user cannot edit`, async () => assert.equal(await call('PUT', url, 3, body), 403));
  test(`${name}: not logged in cannot edit`, async () => assert.equal(await call('PUT', url, null, body), 401));
  test(`${name}: owner can delete`, async () => assert.equal(await call('DELETE', url, 2), 200));
  test(`${name}: another user cannot delete`, async () => assert.equal(await call('DELETE', url, 3), 403));
  test(`${name}: not logged in cannot delete`, async () => assert.equal(await call('DELETE', url), 401));
}

test('edit checks the data', async () => {
  assert.equal(await call('PUT', '/api/posts/5', 2, { title: '', body: 'B' }), 400);
  assert.equal(await call('PUT', '/api/products/5', 2, { ...product, price: 0 }), 400);
  assert.equal(await call('PUT', '/api/products/5', 2, { ...product, type: 'car' }), 400);
  assert.equal(await call('PUT', '/api/questions/5', 2, { question: 'short' }), 400);
});

test('unknown items give 404', async () => {
  assert.equal(await call('DELETE', '/api/posts/99', 2), 404);
  assert.equal(await call('PUT', '/api/products/99', 2, product), 404);
});

test('an answered question cannot be edited', async () => {
  state.questionStatus = 'answered';
  assert.equal(await call('PUT', '/api/questions/5', 2, { question: 'How do I treat leaf rust?' }), 409);
  state.questionStatus = 'pending';
});

// ---- Product photo ----
test('only the seller can change a product photo', async () => {
  const form = new FormData();
  form.append('image', new Blob([Buffer.from('x')], { type: 'image/jpeg' }), 'a.jpg');
  const send = (as) => fetch(`http://127.0.0.1:${port}/api/products/5/image`, {
    method: 'PUT', headers: as ? { authorization: `Bearer ${token(as)}` } : {}, body: form
  }).then((r) => r.status);
  assert.equal(await send(3), 403);
  assert.equal(await send(null), 401);
  assert.equal(await call('PUT', '/api/products/5/image', 2), 400); // no file sent
});

// ---- Answering questions ----
test('agronomist and admin can answer, others cannot', async () => {
  const answer = { answer: 'Spray early in the morning.' };
  assert.equal(await call('PUT', '/api/questions/5/answer', 4, answer), 200);
  assert.equal(await call('PUT', '/api/questions/5/answer', 1, answer), 200);
  assert.equal(await call('PUT', '/api/questions/5/answer', 2, answer), 403);
  assert.equal(await call('PUT', '/api/questions/5/answer', 5, answer), 403);
  assert.equal(await call('PUT', '/api/questions/5/answer', 4, { answer: 'no' }), 400);
  assert.equal(await call('PUT', '/api/questions/99/answer', 4, answer), 404);
});

// ---- Disease library is open to every role ----
test('every role can read the disease library', async () => {
  for (const id of [1, 2, 4, 5]) assert.equal(await call('GET', '/api/diseases', id), 200);
  assert.equal(await call('GET', '/api/diseases'), 401);
});

// ---- Admin only ----
test('admin routes are for admin only', async () => {
  for (const url of ['/api/admin/stats', '/api/admin/users', '/api/admin/reports']) {
    assert.equal(await call('GET', url, 1), 200);
    assert.equal(await call('GET', url, 2), 403);
    assert.equal(await call('GET', url, 5), 403);
    assert.equal(await call('GET', url), 401);
  }
  assert.equal(await call('DELETE', '/api/admin/users/2', 1), 200);
  assert.equal(await call('DELETE', '/api/admin/users/1', 1), 400); // not yourself
  assert.equal(await call('DELETE', '/api/admin/users/2', 2), 403);
  assert.equal(await call('DELETE', '/api/admin/questions/5', 1), 200);
  assert.equal(await call('DELETE', '/api/admin/comments/5', 1), 200);
  assert.equal(await call('DELETE', '/api/admin/reports/5', 1), 200);
  assert.equal(await call('POST', '/api/admin/diseases', 2, { name: 'a', crop: 'b', symptoms: 'c', treatment: 'd' }), 403);
});

// ---- Reports ----
test('reports', async () => {
  const report = { type: 'post', id: 5, reason: 'Spam' };
  assert.equal(await call('POST', '/api/reports', 3, report), 201);          // someone else's item
  assert.equal(await call('POST', '/api/reports', 2, report), 400);          // own item
  assert.equal(await call('POST', '/api/reports', null, report), 401);       // not logged in
  assert.equal(await call('POST', '/api/reports', 3, { ...report, reason: 'x' }), 400);
  assert.equal(await call('POST', '/api/reports', 3, { ...report, type: 'user' }), 400);
  assert.equal(await call('POST', '/api/reports', 3, { ...report, id: 99 }), 404);
});


// ---- Registration with address ----
test('registration saves division, district, upazila, union and village', async () => {
  const body = {
    name: 'New Farmer', email: 'new@x.com', password: 'Passw0rdOK', phone: '01700000000',
    division: 'Chattagram', district: 'Comilla', upazila: 'Debidwar', union_name: 'Subil', village: 'Test Village', role: 'farmer'
  };
  assert.equal(await call('POST', '/api/auth/register', null, body), 201);
  const saved = state.lastUserInsert;
  for (const value of ['Chattagram', 'Comilla', 'Debidwar', 'Subil', 'Test Village']) {
    assert.ok(saved.includes(value), `${value} was not saved`);
  }
});

test('registration still works with no address, and rejects bad input', async () => {
  const base = { name: 'A', email: 'a1@x.com', password: 'Passw0rdOK' };
  assert.equal(await call('POST', '/api/auth/register', null, base), 201);
  assert.equal(await call('POST', '/api/auth/register', null, { ...base, password: 'short1' }), 400);
  assert.equal(await call('POST', '/api/auth/register', null, { ...base, password: 'onlyletters' }), 400);
  assert.equal(await call('POST', '/api/auth/register', null, { ...base, village: 'x'.repeat(81) }), 400);
  assert.equal(await call('POST', '/api/auth/register', null, { ...base, division: 123 }), 400);
  assert.equal(await call('POST', '/api/auth/register', null, { ...base, role: 'admin' }), 400);
});
