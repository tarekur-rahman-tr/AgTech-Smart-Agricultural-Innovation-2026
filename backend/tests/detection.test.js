// Tests for the detection routes. A tiny fake "AI service" stands in for the real one.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret-'.repeat(4);

const saved = [];
globalThis.__TEST_POOL__ = {
  execute: async (sql, p = []) => {
    if (sql.includes('FROM users WHERE id')) return [[{ id: p[0], name: 'U', email: 'u@x.com', role: 'farmer' }]];
    if (sql.startsWith('INSERT INTO detections')) { saved.push(p); return [{ insertId: 1 }]; }
    return [[]];
  },
  query: async () => [[]]
};

let app, appServer, aiServer, port;
const aiBehaviour = { predict: null, health: null };

before(async () => {
  const ai = express();
  ai.post('/predict', (_q, res) => aiBehaviour.predict(res));
  ai.get('/health', (_q, res) => aiBehaviour.health(res));
  aiServer = ai.listen(0);
  process.env.AI_SERVICE_URL = `http://127.0.0.1:${aiServer.address().port}`;

  app = express();
  app.use('/api/detect', (await import('../routes/detection.js')).default);
  app.use((e, _q, res, _n) => res.status(400).json({ message: e.message }));
  appServer = app.listen(0);
  port = appServer.address().port;
});

after(() => { appServer.close(); aiServer.close(); });

const token = jwt.sign({ id: 4 }, process.env.JWT_SECRET);

async function detect({ crop = 'Rice', image = true, auth = true } = {}) {
  const form = new FormData();
  if (image) form.append('image', new Blob([Buffer.from('x')], { type: 'image/jpeg' }), 'leaf.jpg');
  if (crop) form.append('crop', crop);
  const res = await fetch(`http://127.0.0.1:${port}/api/detect`, {
    method: 'POST', headers: auth ? { authorization: `Bearer ${token}` } : {}, body: form
  });
  return { status: res.status, body: await res.json() };
}

test('a good prediction is returned and saved to history', async () => {
  aiBehaviour.predict = (res) => res.json({ success: true, crop: 'Rice', status: 'detected', disease: 'Rice___Leaf_Blast', confidence: 90, predictions: [] });
  const { status, body } = await detect();
  assert.equal(status, 200);
  assert.equal(body.disease, 'Rice___Leaf_Blast');
  assert.deepEqual(saved.at(-1), [4, 'Rice', 'Rice___Leaf_Blast', 90, 'detected']);
});

test('the AI service reason is passed to the user', async () => {
  aiBehaviour.predict = (res) => res.status(503).json({ detail: 'The AI model for Rice is not ready. Reason: cannot download' });
  const { status, body } = await detect();
  assert.equal(status, 503);
  assert.match(body.message, /model for Rice is not ready/);
});

test('input checks', async () => {
  assert.equal((await detect({ crop: '' })).status, 400);
  assert.equal((await detect({ image: false })).status, 400);
  assert.equal((await detect({ auth: false })).status, 401);
});

test('status reports the AI service as online with its crops', async () => {
  aiBehaviour.health = (res) => res.json({ model_loaded: true, available_crops: ['Rice', 'Wheat'], models: { cropleaf: { loaded: true } } });
  const res = await fetch(`http://127.0.0.1:${port}/api/detect/status`, { headers: { authorization: `Bearer ${token}` } });
  const body = await res.json();
  assert.equal(body.online, true);
  assert.equal(body.modelsReady, true);
  assert.deepEqual(body.availableCrops, ['Rice', 'Wheat']);
});

test('a stopped AI service gives a clear message and status says offline', async () => {
  const goodUrl = process.env.AI_SERVICE_URL;
  process.env.AI_SERVICE_URL = 'http://127.0.0.1:1';           // nothing listens here
  try {
    const { status, body } = await detect();
    assert.equal(status, 503);
    assert.match(body.message, /not running or cannot be reached/);
    const res = await fetch(`http://127.0.0.1:${port}/api/detect/status`, { headers: { authorization: `Bearer ${token}` } });
    assert.equal((await res.json()).online, false);
  } finally {
    process.env.AI_SERVICE_URL = goodUrl;
  }
});
