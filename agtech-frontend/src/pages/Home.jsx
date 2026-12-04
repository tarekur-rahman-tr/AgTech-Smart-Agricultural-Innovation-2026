import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getWeather } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

const features = [
  ['Community', 'Share tips and farming problems with other farmers.', '/community'],
  ['Ask an Agronomist', 'Get expert help for problems on your farm.', '/ask-expert'],
  ['AI Detection', 'Upload a leaf photo and get a diagnosis.', '/ai-detection'],
  ['Marketplace', 'Buy and sell crops and affordable equipment.', '/marketplace'],
];

export default function Home() {
  const { user } = useAuth();
  const [weather, setWeather] = useState(null);

  useEffect(() => {
    getWeather(user?.district || 'Dhaka').then(setWeather).catch(() => setWeather(null));
  }, [user]);

  return (
    <div className="container">
      <section className="hero">
        <div className="hero-text">
          <h1>Ask. Share. Grow.</h1>
          <p className="muted" style={{ fontSize: 21 }}>
            Knowledge, expert help, AI tools and a marketplace for the farmers of Bangladesh.
          </p>
          <div className="row">
            <Link className="btn" to="/ai-detection">Detect Disease</Link>
            <Link className="btn outline" to="/marketplace">Sell Now</Link>
          </div>
        </div>
        <div className="card" style={{ flex: '0 1 380px', minWidth: 260 }}>
          <p className="muted">Weather today{weather ? ` · ${weather.district}` : ''}</p>
          {weather ? (
            <>
              <p className="big-temp">{weather.temp}°C</p>
              <p className="muted">{weather.condition}</p>
              {weather.alert && <div className="alert">{weather.alert}</div>}
            </>
          ) : <p className="muted">Weather is not available right now.</p>}
        </div>
      </section>

      <section>
        <h2 className="title" style={{ fontSize: 30, marginBottom: 20 }}>What you can do</h2>
        <div className="grid">
          {features.map(([t, d, to]) => (
            <div className="card" key={t}>
              <h3 style={{ fontSize: 22, color: 'var(--g9)' }}>{t}</h3>
              <p className="muted">{d}</p>
              <Link className="btn outline" to={to} style={{ marginTop: 'auto' }}>Open {t}</Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
