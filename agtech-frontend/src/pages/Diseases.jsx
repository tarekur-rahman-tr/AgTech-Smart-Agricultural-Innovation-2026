import { useEffect, useState } from 'react';
import { getDiseases } from '../services/api.js';
import Loader from '../components/Loader.jsx';
import { useLang } from '../i18n/LanguageContext.jsx';

export default function Diseases() {
  const { t } = useLang();
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getDiseases().then(setItems).catch(() => setError(t('dis_error'))).finally(() => setLoading(false));
  }, []);

  const shown = items.filter((d) => (d.name + d.crop).toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="container">
      <h1 className="title">{t('dis_title')}</h1>
      <label className="muted">{t('dis_search')}
        <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('dis_placeholder')} />
      </label>
      {loading && <Loader />}
      {error && <div className="alert">{error}</div>}
      {!loading && !error && shown.length === 0 && <p className="muted">{t('dis_none')}</p>}
      <div className="grid">
        {shown.map((d) => (
          <div className="card" key={d.id}>
            <div className="ph">
              {d.image_url
                ? <img src={d.image_url} alt={d.name} loading="lazy" />
                : t('mk_photo')}
            </div>
            <h3>{d.name}</h3>
            <p className="muted">{d.crop}</p>
            <button className="btn outline small" aria-expanded={openId === d.id} onClick={() => setOpenId(openId === d.id ? null : d.id)}>
              {openId === d.id ? t('dis_hide') : t('dis_show')}
            </button>
            {openId === d.id && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <p><strong>{t('dis_symptoms')}</strong> {d.symptoms}</p>
                <p><strong>{t('dis_treatment')}</strong> {d.treatment}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
