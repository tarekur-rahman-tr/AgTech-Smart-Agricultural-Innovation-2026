// Photo upload tests for posts, questions and disease records. Nothing real is uploaded.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret-'.repeat(4);

const users = {
  1: { id: 1, name: 'Admin', email: 'a@x.com', role: 'admin' },
  2: { id: 2, name: 'Farmer', email: 'f@x.com', role: 'farmer' },
  3: { id: 3, name: 'Expert', email: 'e@x.com', role: 'agronomist' }
};
const state = { sql: [], uploads: [], destroyed: [], failInsert: false, counter: 0 };

globalThis.__TEST_CLOUDINARY__ = {
  uploader: {
    upload_stream: (options, done) => ({
      end: () => {
        state.uploads.push(options.folder);
        const n = ++state.counter;
        done(null, { secure_url: `https://img.test/${n}.jpg`, public_id: `new-${n}` });
      }
    }),
    destroy: async (id) => { state.destroyed.push(id); }
  }
};

globalThis.__TEST_POOL__ = {
  execute: async (sql, p = []) => {
    state.sql.push({ sql: sql.replace(/\s+/g, ' ').trim(), p });
    if (sql.startsWith('INSERT') && state.failInsert) throw new Error('database is down');
    if (sql.startsWith('INSERT')) return [{ insertId: 11 }];
    if (sql.startsWith('UPDATE') || sql.startsWith('DELETE')) return [{ affectedRows: 1 }];
    const table = sql.match(/FROM (\w+)/)?.[1];
    if (/^\s*SELECT image_public_id FROM/.test(sql)) return [[{ image_public_id: `old-${table}` }]];
    if (/^\s*SELECT user_id, image_public_id FROM/.test(sql)) return [[{ user_id: 2, image_public_id: `old-${table}` }]];
    if (sql.includes('FROM users WHERE id')) return [[users[p[0]]].filter(Boolean)];
    if (sql.includes('FROM diseases')) return [[{ id: 1, name: 'Blast', crop: 'Rice', image_url: 'https://img.test/d.jpg' }]];
    return [[]];
  },
  query: async () => [[]]
};

let server, port;
before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/posts', (await import('../routes/community.js')).default);
  app.use('/api/questions', (await import('../routes/questions.js')).default);
  app.use('/api/diseases', (await import('../routes/diseases.js')).default);
  app.use('/api/admin', (await import('../routes/admin.js')).default);
  app.use((e, _q, res, _n) => res.status(500).json({ message: e.message }));
  server = app.listen(0);
  port = server.address().port;
});
after(() => server.close());
beforeEach(() => Object.assign(state, { sql: [], uploads: [], destroyed: [], failInsert: false }));

const token = (id) => jwt.sign({ id }, process.env.JWT_SECRET);
const photo = (type = 'image/jpeg', bytes = 10) => new Blob([Buffer.alloc(bytes, 1)], { type });
const insertOf = (table) => state.sql.find((s) => s.sql.startsWith(`INSERT INTO ${table}`));

async function send(method, url, as, { fields = {}, image, json } = {}) {
  const headers = as ? { authorization: `Bearer ${token(as)}` } : {};
  let body;
  if (json) { headers['content-type'] = 'application/json'; body = JSON.stringify(json); }
  else {
    body = new FormData();
    for (const [k, v] of Object.entries(fields)) body.append(k, v);
    if (image) body.append('image', image, 'leaf.jpg');
  }
  const res = await fetch(`http://127.0.0.1:${port}${url}`, { method, headers, body });
  return { status: res.status, body: await res.json() };
}

// ---------------- community posts ----------------
test('a post can carry a photo, which is stored and linked', async () => {
  const { status, body } = await send('POST', '/api/posts', 2, { fields: { title: 'Leaf spots', body: 'Help' }, image: photo() });
  assert.equal(status, 201);
  assert.equal(body.image_url, 'https://img.test/1.jpg');
  assert.deepEqual(state.uploads, ['agtech/posts']);
  assert.deepEqual(insertOf('posts').p, [2, 'Leaf spots', 'Help', 'https://img.test/1.jpg', 'new-1']);
});

test('a post without a photo still works, as plain JSON or as a form', async () => {
  const asJson = await send('POST', '/api/posts', 2, { json: { title: 'T', body: 'B' } });
  assert.equal(asJson.status, 201);
  assert.equal(asJson.body.image_url, null);
  const asForm = await send('POST', '/api/posts', 2, { fields: { title: 'T', body: 'B' } });
  assert.equal(asForm.status, 201);
  assert.equal(state.uploads.length, 0);
});

test('wrong file types and big files are refused before anything is stored', async () => {
  const pdf = await send('POST', '/api/posts', 2, { fields: { title: 'T', body: 'B' }, image: photo('application/pdf') });
  assert.equal(pdf.status, 400);
  assert.match(pdf.body.message, /JPG, PNG or WebP/);
  const big = await send('POST', '/api/posts', 2, { fields: { title: 'T', body: 'B' }, image: photo('image/png', 5 * 1024 * 1024 + 10) });
  assert.equal(big.status, 400);
  assert.match(big.body.message, /5 MB/);
  assert.equal(state.uploads.length, 0);
  assert.equal(insertOf('posts'), undefined);
});

test('if saving fails after the upload, the uploaded photo is removed again', async () => {
  state.failInsert = true;
  const { status } = await send('POST', '/api/posts', 2, { fields: { title: 'T', body: 'B' }, image: photo() });
  assert.equal(status, 500);
  assert.equal(state.destroyed.length, 1);
  assert.match(state.destroyed[0], /^new-/);
});

test('missing text is refused and no photo is uploaded', async () => {
  const { status } = await send('POST', '/api/posts', 2, { fields: { title: '', body: 'B' }, image: photo() });
  assert.equal(status, 400);
  assert.equal(state.uploads.length, 0);
});

test('deleting your own post also deletes its stored photo; others cannot', async () => {
  assert.equal((await send('DELETE', '/api/posts/5', 2)).status, 200);
  assert.deepEqual(state.destroyed, ['old-posts']);
  state.destroyed.length = 0;
  assert.equal((await send('DELETE', '/api/posts/5', 3)).status, 403);
  assert.equal(state.destroyed.length, 0);
});

// ---------------- questions ----------------
test('a farmer can attach a photo to a question; other roles cannot ask', async () => {
  const ok = await send('POST', '/api/questions', 2, { fields: { question: 'What is wrong with my rice leaves?' }, image: photo('image/webp') });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.image_url, 'https://img.test/' + state.counter + '.jpg');
  assert.deepEqual(state.uploads, ['agtech/questions']);
  assert.equal((await send('POST', '/api/questions', 3, { fields: { question: 'What is wrong with my rice leaves?' }, image: photo() })).status, 403);
  assert.equal((await send('POST', '/api/questions', 2, { fields: { question: 'short' }, image: photo() })).status, 400);
});

test('deleting a question deletes its photo', async () => {
  assert.equal((await send('DELETE', '/api/questions/5', 2)).status, 200);
  assert.deepEqual(state.destroyed, ['old-questions']);
});

// ---------------- diseases ----------------
test('the disease list includes each record\'s photo', async () => {
  const res = await fetch(`http://127.0.0.1:${port}/api/diseases`, { headers: { authorization: `Bearer ${token(2)}` } });
  assert.equal(res.status, 200);
  assert.equal((await res.json())[0].image_url, 'https://img.test/d.jpg');
  assert.match(state.sql.find((s) => s.sql.includes('FROM diseases')).sql, /image_url/);
});

test('only admin can add a disease record with a photo, and deleting it removes the photo', async () => {
  const fields = { name: 'Leaf Blast', crop: 'Rice', symptoms: 'Spots', treatment: 'See an expert' };
  const ok = await send('POST', '/api/admin/diseases', 1, { fields, image: photo() });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.image_url, 'https://img.test/' + state.counter + '.jpg');
  assert.deepEqual(state.uploads, ['agtech/diseases']);
  assert.equal((await send('POST', '/api/admin/diseases', 2, { fields, image: photo() })).status, 403);
  assert.equal((await send('POST', '/api/admin/diseases', 1, { fields: { ...fields, name: '' }, image: photo() })).status, 400);
  assert.equal((await send('DELETE', '/api/admin/diseases/5', 1)).status, 200);
  assert.deepEqual(state.destroyed, ['old-diseases']);
});

test('admin deleting a post or question also removes the photo', async () => {
  await send('DELETE', '/api/admin/posts/5', 1);
  await send('DELETE', '/api/admin/questions/5', 1);
  assert.deepEqual(state.destroyed.sort(), ['old-posts', 'old-questions']);
});

test('admin deleting a user removes every photo that user stored', async () => {
  assert.equal((await send('DELETE', '/api/admin/users/2', 1)).status, 200);
  assert.deepEqual(state.destroyed.sort(), ['old-posts', 'old-products', 'old-questions', 'old-users']);
});

// ---------------- adding the new columns to an existing database ----------------
test('only missing columns are added to an existing database', async () => {
  const { addMissingColumns } = await import('../config/ensureTables.js');
  const have = new Set(['posts.image_url', 'posts.image_public_id']);
  const alters = [];
  const db = {
    query: async (sql, p) => {
      if (sql.startsWith('SELECT 1')) return [have.has(`${p[1]}.${p[2]}`) ? [{ 1: 1 }] : []];
      alters.push(sql);
      return [{}];
    }
  };
  await addMissingColumns(db, 'agtech');
  assert.equal(alters.length, 8);                       // questions x2, diseases x2, products x4
  assert.ok(alters.every((s) => s.startsWith('ALTER TABLE')));
  assert.ok(!alters.some((s) => s.includes('`posts`')));
  assert.equal(alters.filter((s) => s.includes('`products`')).length, 4);
});
