import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getWeather } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLang } from '../i18n/LanguageContext.jsx';

const features = [
  ['home_f_community', 'home_f_community_d', '/community'],
  ['home_f_ask', 'home_f_ask_d', '/ask-expert'],
  ['home_f_detect', 'home_f_detect_d', '/ai-detection'],
  ['home_f_market', 'home_f_market_d', '/marketplace'],
];

export default function Home() {
  const { user } = useAuth();
  const { t } = useLang();
  const [weather, setWeather] = useState(null);

  useEffect(() => {
    getWeather({
      district: user?.district || 'Dhaka',
      ...(user?.upazila ? { upazila: user.upazila } : {})
    })
      .then(setWeather)
      .catch(() => setWeather(null));
  }, [user]);

  return (
    <div className="container">
      <section className="hero">
        <div className="hero-text">
          <h1>{t('home_title')}</h1>
          <p className="muted" style={{ fontSize: 21 }}>
            {t('home_sub')}
          </p>
          <div className="row">
            <Link className="btn" to="/ai-detection">{t('home_detect_btn')}</Link>
            <Link className="btn outline" to="/marketplace">{t('home_sell_btn')}</Link>
          </div>
        </div>
        <div className="card" style={{ flex: '0 1 380px', minWidth: 260 }}>
          <p className="muted">{t('home_weather_today')}{weather ? ` · ${weather.place || weather.district}` : ''}</p>
          {weather ? (
            <>
              <p className="big-temp">{weather.temp}°C</p>
              <p className="muted">{weather.condition}</p>
              {weather.alert && <div className="alert">{weather.alert}</div>}
              {weather.upazilaNotFound && <p className="muted" style={{ fontSize: 14 }}>{t('weather_fallback')}</p>}
            </>
          ) : <p className="muted">{t('home_weather_na')}</p>}
        </div>
      </section>

      <section>
        <h2 className="title" style={{ fontSize: 30, marginBottom: 20 }}>{t('home_what')}</h2>
        <div className="grid">
          {features.map(([title, d, to]) => (
            <div className="card" key={title}>
              <h3 style={{ fontSize: 22, color: 'var(--g9)' }}>{t(title)}</h3>
              <p className="muted">{t(d)}</p>
              <Link className="btn outline" to={to} style={{ marginTop: 'auto' }}>{t('home_open')} {t(title)}</Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
