import { useEffect, useState } from 'react';
import { adminStats, adminList, adminDelete, adminAddDisease, getDiseases } from '../services/api.js';
import Loader from '../components/Loader.jsx';
import ImagePicker from '../components/ImagePicker.jsx';
import { useLang } from '../i18n/LanguageContext.jsx';

const tabs = [
  ['users', 'adm_users'],
  ['products', 'adm_products'],
  ['posts', 'adm_posts'],
  ['diseases', 'adm_diseases'],
  ['reports', 'adm_reports'],
];

const emptyDisease = { name: '', crop: '', symptoms: '', treatment: '' };

export default function Admin() {
  const { t } = useLang();
  const [tab, setTab] = useState('users');
  const [stats, setStats] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [disease, setDisease] = useState(emptyDisease);
  const [diseaseImage, setDiseaseImage] = useState(null);

  const loadStats = () => adminStats().then(setStats).catch(() => {});

  const loadRows = async (what) => {
    setLoading(true);
    setError('');
    try {
      setRows(what === 'diseases' ? await getDiseases() : await adminList(what));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load data.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadStats(); }, []);
  useEffect(() => { loadRows(tab); }, [tab]);

  const remove = async (id) => {
    if (!window.confirm(t('adm_confirm'))) return;
    try {
      await adminDelete(tab, id);
      await loadRows(tab);
      loadStats();
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed.');
    }
  };

  const addDisease = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await adminAddDisease({ ...disease, image: diseaseImage });
      setDisease(emptyDisease);
      setDiseaseImage(null);
      loadRows('diseases');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not add the disease.');
    }
  };

  // Reports: delete the reported item, or just dismiss the report
  const typeRoute = { post: 'posts', product: 'products', question: 'questions', comment: 'comments' };

  const deleteReported = async (r) => {
    if (!window.confirm(t('adm_confirm'))) return;
    try {
      await adminDelete(typeRoute[r.target_type], r.target_id);
      await adminDelete('reports', r.id);
      await loadRows('reports');
      loadStats();
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed.');
    }
  };

  const cell = (r) => {
    if (tab === 'reports') {
      return `${t('rep_' + r.target_type)} #${r.target_id}: ${r.summary || t('adm_gone')} — "${r.reason}" (${t('adm_reported_by')} ${r.reporter})`;
    }
    if (tab === 'users') return `${r.name} (${r.email}) - ${r.role}${r.district ? ', ' + r.district : ''}`;
    if (tab === 'products') return `${r.title} - ${r.type}, ${r.price} Tk, seller: ${r.seller}`;
    if (tab === 'posts') return `${r.title} - by ${r.author}`;
    return `${r.name} - ${r.crop}`;
  };

  return (
    <div className="container">
      <h1 className="title">{t('adm_title')}</h1>

      {stats && (
        <div className="card">
          <p>
            <strong>{stats.users}</strong> users, <strong>{stats.products}</strong> products,{' '}
            <strong>{stats.posts}</strong> posts, <strong>{stats.pendingQuestions}</strong> {t('adm_pending')},{' '}
            <strong>{stats.reports ?? 0}</strong> {t('adm_pending_reports')}
          </p>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={'btn small' + (tab === key ? '' : ' outline')}
            onClick={() => setTab(key)}
          >
            {t(label)}
          </button>
        ))}
      </div>

      {error && <div className="alert" role="alert">{error}</div>}

      {tab === 'diseases' && (
        <form className="card" onSubmit={addDisease}>
          <h3>{t('adm_add_title')}</h3>
          <input className="input" placeholder={t('adm_name')} value={disease.name} onChange={(e) => setDisease({ ...disease, name: e.target.value })} />
          <input className="input" placeholder={t('adm_crop')} value={disease.crop} onChange={(e) => setDisease({ ...disease, crop: e.target.value })} />
          <textarea className="input" rows="2" placeholder={t('adm_symptoms')} value={disease.symptoms} onChange={(e) => setDisease({ ...disease, symptoms: e.target.value })} />
          <textarea className="input" rows="2" placeholder={t('adm_treatment')} value={disease.treatment} onChange={(e) => setDisease({ ...disease, treatment: e.target.value })} />
          <ImagePicker file={diseaseImage} onChange={setDiseaseImage} onError={setError} />
          <button className="btn" style={{ alignSelf: 'flex-start' }}>{t('adm_add_btn')}</button>
        </form>
      )}

      {loading && <Loader />}

      {!loading && rows.length === 0 && !error && <p className="muted">{t('adm_nothing')}</p>}

      {rows.map((r) => (
        <div className="card" key={r.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{cell(r)}</span>
          {tab === 'reports' ? (
            <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {r.summary && (
                <button type="button" className="btn small outline" onClick={() => deleteReported(r)}>{t('adm_delete_item')}</button>
              )}
              <button type="button" className="btn small outline" onClick={() => remove(r.id)}>{t('adm_dismiss')}</button>
            </span>
          ) : (
            <button type="button" className="btn small outline" onClick={() => remove(r.id)}>{t('adm_delete')}</button>
          )}
        </div>
      ))}
    </div>
  );
}
