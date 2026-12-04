import { useEffect, useState } from 'react';
import { getWeather, districts } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Loader from '../components/Loader.jsx';

export default function Weather() {
  const { user } = useAuth();
  const [district, setDistrict] = useState(user?.district || districts[0]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true); setError('');
    getWeather(district).then(setData).catch(() => setError('Could not load the weather. Try again.')).finally(() => setLoading(false));
  }, [district]);

  return (
    <div className="container">
      <div className="between">
        <h1 className="title">Weather Alerts</h1>
        <label>District
          <select className="input" value={district} onChange={(e) => setDistrict(e.target.value)} style={{ width: 240 }}>
            {districts.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      {loading && <Loader />}
      {data && !loading && (
        <>
          {data.alert && <div className="alert" style={{ fontSize: 19 }}>{data.alert}</div>}
          <div className="card">
            <p className="muted">Now in {data.district}</p>
            <p className="big-temp">{data.temp}°C</p>
            <p className="muted">{data.condition}</p>
          </div>
          <div className="forecast">
            {data.forecast.map((f) => (
              <div className="card" key={f.day} style={{ alignItems: 'center' }}>
                <h3>{f.day}</h3>
                <p>{f.temp}°C</p>
                <p className="muted">{f.condition}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
