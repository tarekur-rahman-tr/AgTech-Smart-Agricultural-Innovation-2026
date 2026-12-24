// Weather route tests. A fake OpenWeather server answers instead of the real one.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret-'.repeat(4);
process.env.OPENWEATHER_API_KEY = 'fake-key';

globalThis.__TEST_POOL__ = {
  execute: async (sql, p = []) => sql.includes('FROM users WHERE id')
    ? [[{ id: p[0], name: 'U', email: 'u@x.com', role: 'farmer' }]] : [[]],
  query: async () => [[]]
};

const seen = { forecast: [], geo: [] };
let geoAnswer = [];
let reverseAnswer = [];
let owmServer, appServer, port;

before(async () => {
  const owm = express();
  owm.get('/geo/1.0/direct', (q, res) => { seen.geo.push(q.query.q); res.json(geoAnswer); });
  owm.get('/geo/1.0/reverse', (_q, res) => res.json(reverseAnswer));
  owm.get('/data/2.5/forecast', (q, res) => {
    seen.forecast.push({ lat: Number(q.query.lat), lon: Number(q.query.lon) });
    res.json({ list: [
      { dt_txt: '2026-12-24 00:00:00', main: { temp: 24.4 }, weather: [{ description: 'clear sky' }] },
      { dt_txt: '2026-12-25 00:00:00', main: { temp: 26.1 }, weather: [{ description: 'light rain' }] }
    ] });
  });
  owmServer = owm.listen(0);
  process.env.OPENWEATHER_BASE = `http://127.0.0.1:${owmServer.address().port}`;

  const app = express();
  app.use('/api/weather', (await import('../routes/weather.js')).default);
  app.use((e, _q, res, _n) => res.status(500).json({ message: e.message }));
  appServer = app.listen(0);
  port = appServer.address().port;
});

after(() => { appServer.close(); owmServer.close(); });

const token = jwt.sign({ id: 4 }, process.env.JWT_SECRET);
const get = async (query, auth = true) => {
  const res = await fetch(`http://127.0.0.1:${port}/api/weather?${new URLSearchParams(query)}`, {
    headers: auth ? { authorization: `Bearer ${token}` } : {}
  });
  return { status: res.status, body: await res.json() };
};

test('a district uses its known coordinates and needs no search', async () => {
  seen.geo.length = 0; seen.forecast.length = 0;
  const { status, body } = await get({ district: 'Rajshahi' });
  assert.equal(status, 200);
  assert.equal(seen.geo.length, 0);                    // coordinates came from our own list
  assert.ok(Math.abs(seen.forecast[0].lat - 24.37) < 0.1);
  assert.equal(body.precision, 'district');
  assert.equal(body.place, 'Rajshahi');
  assert.equal(body.temp, 24);
  assert.equal(body.forecast.length, 2);
});

test('an upazila close to its district is used', async () => {
  geoAnswer = [{ lat: 23.6, lon: 90.9 }];             // near Comilla (23.47, 91.18)
  const { body } = await get({ district: 'Comilla', upazila: 'Debidwar' });
  assert.equal(body.precision, 'upazila');
  assert.equal(body.place, 'Debidwar, Comilla');
  assert.equal(body.upazilaNotFound, false);
  assert.deepEqual(seen.forecast.at(-1), { lat: 23.6, lon: 90.9 });
});

test('the nearest match wins when the name exists in several places', async () => {
  geoAnswer = [{ lat: 25.9, lon: 88.7 }, { lat: 23.5, lon: 91.0 }];   // far one first
  const { body } = await get({ district: 'Comilla', upazila: 'Sadar' });
  assert.equal(body.precision, 'upazila');
  assert.deepEqual(seen.forecast.at(-1), { lat: 23.5, lon: 91.0 });
});

test('an upazila that cannot be placed falls back to the district', async () => {
  geoAnswer = [{ lat: 25.9, lon: 88.7 }];             // hundreds of km away
  const { body } = await get({ district: 'Comilla', upazila: 'Sadar' });
  assert.equal(body.precision, 'district');
  assert.equal(body.upazilaNotFound, true);
  assert.equal(body.place, 'Comilla');
  geoAnswer = [];
  const none = await get({ district: 'Comilla', upazila: 'Nowhere' });
  assert.equal(none.body.upazilaNotFound, true);
});

test('current location uses the coordinates and names the place', async () => {
  reverseAnswer = [{ name: 'Chittagong' }];
  const { status, body } = await get({ lat: '22.35', lon: '91.78' });
  assert.equal(status, 200);
  assert.equal(body.precision, 'gps');
  assert.equal(body.place, 'Chittagong');
  assert.deepEqual(seen.forecast.at(-1), { lat: 22.35, lon: 91.78 });
  reverseAnswer = [];
  const unnamed = await get({ lat: '22.35', lon: '91.78' });
  assert.equal(unnamed.body.place, '22.35, 91.78');
});

test('bad input and missing login', async () => {
  assert.equal((await get({ lat: '999', lon: '10' })).status, 400);
  assert.equal((await get({ district: 'Dhaka' }, false)).status, 401);
  geoAnswer = [];
  assert.equal((await get({ district: 'Atlantis' })).status, 404);
});

test('older district spellings are understood without a search', async () => {
  for (const name of ['Barishal', 'Chittagong', "Cox's Bazar", 'Jessore', 'dhaka', 'COMILLA']) {
    seen.geo.length = 0;
    const { status } = await get({ district: name });
    assert.equal(status, 200, name);
    assert.equal(seen.geo.length, 0, `${name} should not need a search`);
  }
});
