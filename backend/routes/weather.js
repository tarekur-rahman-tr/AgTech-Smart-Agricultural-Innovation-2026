
import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const district = String(req.query.district || 'Dhaka');
    const key = process.env.OPENWEATHER_API_KEY;

    if (!key) {
      return res.status(503).json({
        message: 'Weather service is not configured. Add OPENWEATHER_API_KEY to backend .env.'
      });
    }

    const geoUrl = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(district)},BD&limit=1&appid=${key}`;
    const geoResponse = await fetch(geoUrl);

    if (!geoResponse.ok) {
      throw new Error('Weather provider could not locate this district.');
    }

    const places = await geoResponse.json();

    if (!places.length) {
      return res.status(404).json({
        message: 'Weather location not found.'
      });
    }

    const { lat, lon } = places[0];

    const weatherUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${key}`;
    const weatherResponse = await fetch(weatherUrl);

    if (!weatherResponse.ok) {
      throw new Error('Weather provider request failed.');
    }

    const data = await weatherResponse.json();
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
      district,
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
