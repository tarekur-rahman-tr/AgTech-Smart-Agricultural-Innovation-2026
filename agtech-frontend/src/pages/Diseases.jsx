import { useEffect, useState } from 'react';
import { getDiseases } from '../services/api.js';
import Loader from '../components/Loader.jsx';

export default function Diseases() {
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getDiseases().then(setItems).catch(() => setError('Could not load diseases. Try again.')).finally(() => setLoading(false));
  }, []);

  const shown = items.filter((d) => (d.name + d.crop).toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="container">
      <h1 className="title">Disease Library</h1>
      <label className="muted">Search diseases
        <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by crop or disease name" />
      </label>
      {loading && <Loader />}
      {error && <div className="alert">{error}</div>}
      {!loading && !error && shown.length === 0 && <p className="muted">No disease matches your search.</p>}
      <div className="grid">
        {shown.map((d) => (
          <div className="card" key={d.id}>
            <div className="ph">Photo</div>
            <h3>{d.name}</h3>
            <p className="muted">{d.crop}</p>
            <button className="btn outline small" aria-expanded={openId === d.id} onClick={() => setOpenId(openId === d.id ? null : d.id)}>
              {openId === d.id ? 'Hide details' : 'Symptoms and treatment'}
            </button>
            {openId === d.id && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <p><strong>Symptoms:</strong> {d.symptoms}</p>
                <p><strong>Treatment:</strong> {d.treatment}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
