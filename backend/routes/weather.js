import { Router } from 'express';
import fs from 'node:fs';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// Coordinates of the 64 district headquarters (used before asking OpenWeather to guess)
const districtCoords = JSON.parse(
  fs.readFileSync(new URL('../data/bdDistrictCoords.json', import.meta.url), 'utf8')
);

// Older or common spellings that people may have saved in their profile
const districtAliases = {
  barishal: 'Barisal', chittagong: 'Chattogram', "cox's bazar": 'Coxsbazar', 'coxs bazar': 'Coxsbazar',
  "cox's bazaar": 'Coxsbazar', bogra: 'Bogura', jessore: 'Jashore', cumilla: 'Comilla',
  nawabganj: 'Chapainawabganj', 'chapai nawabganj': 'Chapainawabganj', jhalokati: 'Jhalakathi',
  jhalakati: 'Jhalakathi', maulvibazar: 'Moulvibazar', netrakona: 'Netrokona',
  khagrachari: 'Khagrachhari', laxmipur: 'Lakshmipur', barisal: 'Barisal', patuakhali: 'Patuakhali'
};

function findDistrict(name) {
  if (districtCoords[name]) return districtCoords[name];
  const lower = String(name).toLowerCase();
  const exact = Object.keys(districtCoords).find((k) => k.toLowerCase() === lower);
  if (exact) return districtCoords[exact];
  const alias = districtAliases[lower];
  return alias ? districtCoords[alias] : undefined;
}

const owmBase = () => process.env.OPENWEATHER_BASE || 'https://api.openweathermap.org';

// An upazila must be this close to its district to be believed (km)
const MAX_UPAZILA_KM = 90;

const isNumber = (v) => v !== undefined && v !== '' && Number.isFinite(Number(v));

function distanceKm(a, b) {
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

async function owm(path, params, key) {
  const query = new URLSearchParams({ ...params, appid: key });
  const response = await fetch(`${owmBase()}${path}?${query}`);
  if (!response.ok) throw new Error('Weather provider request failed.');
  return response.json();
}

// Finds where a place is: known district list first, then OpenWeather's search
async function districtPoint(name, key) {
  const known = findDistrict(name);
  if (known) return { lat: known[0], lon: known[1] };

  const places = await owm('/geo/1.0/direct', { q: `${name},BD`, limit: 1 }, key);
  return places.length ? { lat: places[0].lat, lon: places[0].lon } : null;
}

// Works out where to get the forecast for, and how exact that place is
async function resolvePlace(query, key) {
  const { lat, lon, district, upazila } = query;

  // 1. The visitor's current location
  if (isNumber(lat) && isNumber(lon)) {
    const point = { lat: Number(lat), lon: Number(lon) };
    if (Math.abs(point.lat) > 90 || Math.abs(point.lon) > 180) return { error: 'bad_coords' };

    let place = `${point.lat.toFixed(2)}, ${point.lon.toFixed(2)}`;
    try {
      const found = await owm('/geo/1.0/reverse', { lat: point.lat, lon: point.lon, limit: 1 }, key);
      if (found[0]?.name) place = found[0].name;
    } catch { /* the name is optional */ }

    return { point, place, precision: 'gps' };
  }

  // 2. A district, and maybe an upazila inside it
  const districtName = String(district || 'Dhaka').trim();
  const dPoint = await districtPoint(districtName, key);
  if (!dPoint) return { error: 'not_found' };

  const upazilaName = String(upazila || '').trim();
  if (upazilaName) {
    const candidates = await owm('/geo/1.0/direct', { q: `${upazilaName},BD`, limit: 5 }, key);
    const nearby = candidates
      .map((c) => ({ point: { lat: c.lat, lon: c.lon }, km: distanceKm(dPoint, { lat: c.lat, lon: c.lon }) }))
      .filter((c) => c.km <= MAX_UPAZILA_KM)
      .sort((a, b) => a.km - b.km)[0];

    if (nearby) {
      return { point: nearby.point, place: `${upazilaName}, ${districtName}`, precision: 'upazila' };
    }
    // The upazila could not be placed near its district: show the district and say so
    return { point: dPoint, place: districtName, precision: 'district', upazilaNotFound: true };
  }

  return { point: dPoint, place: districtName, precision: 'district' };
}

router.get('/', requireAuth, requireRole('farmer', 'agronomist', 'business'), async (req, res, next) => {
  try {
    const key = process.env.OPENWEATHER_API_KEY;

    if (!key) {
      return res.status(503).json({
        message: 'Weather service is not configured. Add OPENWEATHER_API_KEY to backend .env.'
      });
    }

    const resolved = await resolvePlace(req.query, key);

    if (resolved.error === 'bad_coords') {
      return res.status(400).json({ message: 'The location is not valid.' });
    }
    if (resolved.error === 'not_found') {
      return res.status(404).json({ message: 'Weather location not found.' });
    }

    const { point, place, precision, upazilaNotFound } = resolved;
    const data = await owm('/data/2.5/forecast', { lat: point.lat, lon: point.lon, units: 'metric' }, key);

    const current = data.list[0];
    const daily = new Map();

    for (const item of data.list) {
      const day = item.dt_txt.slice(0, 10);
      if (!daily.has(day)) daily.set(day, item);
    }

    const forecast = [...daily.entries()].slice(0, 5).map(([day, item], i) => ({
      day: i === 0 ? 'Today' : new Date(`${day}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short' }),
      temp: Math.round(item.main.temp),
      condition: item.weather?.[0]?.description || 'Unknown'
    }));

    const rain = current.rain?.['3h'] || 0;

    res.json({
      district: place,          // the name shown on the page (kept under this name for older pages)
      place,
      precision,
      upazilaNotFound: Boolean(upazilaNotFound),
      temp: Math.round(current.main.temp),
      condition: current.weather?.[0]?.description || 'Unknown',
      alert: rain >= 5 ? 'Rain is currently reported. Check local field conditions.' : '',
      forecast
    });
  } catch (error) {
    next(error);
  }
});

export default router;
