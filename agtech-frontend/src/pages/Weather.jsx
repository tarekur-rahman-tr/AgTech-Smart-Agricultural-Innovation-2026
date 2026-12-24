import { useEffect, useState } from 'react';
import { getWeather } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLang } from '../i18n/LanguageContext.jsx';
import Loader from '../components/Loader.jsx';
import bdLocations from '../data/bdLocations.json';

// Bangladesh address dropdowns: division > district > upazila
const getDistricts = (division) => bdLocations.find((d) => d.name === division)?.districts || [];
const getUpazilas = (division, district) =>
  getDistricts(division).find((d) => d.name === district)?.upazilas || [];
const label = (item) => `${item.name} / ${item.bn_name}`;

// Start from the user's own address if it matches the list, otherwise Dhaka
function startPlace(user) {
  const division = bdLocations.find((d) => d.name === user?.division);
  const district = division?.districts.find((d) => d.name === user?.district);
  if (division && district) {
    const upazila = district.upazilas.find((u) => u.name === user?.upazila);
    return { division: division.name, district: district.name, upazila: upazila ? upazila.name : '' };
  }
  const anyDivision = bdLocations.find((d) => d.districts.some((x) => x.name === user?.district));
  if (anyDivision) return { division: anyDivision.name, district: user.district, upazila: '' };
  const dhaka = bdLocations.find((d) => d.districts.some((x) => x.name === 'Dhaka'));
  return { division: dhaka?.name || bdLocations[0].name, district: 'Dhaka', upazila: '' };
}

export default function Weather() {
  const { user } = useAuth();
  const { t } = useLang();
  const [area, setArea] = useState(() => startPlace(user));
  const [coords, setCoords] = useState(null);      // set when "current location" is used
  const [locating, setLocating] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    const request = coords
      ? { lat: coords.lat, lon: coords.lon }
      : { district: area.district, ...(area.upazila ? { upazila: area.upazila } : {}) };

    getWeather(request)
      .then(setData)
      .catch((err) => setError(err.response?.data?.message || t('weather_error')))
      .finally(() => setLoading(false));
  }, [area.district, area.upazila, coords]);

  const chooseArea = (next) => {
    setCoords(null);
    setArea(next);
  };

  const useMyLocation = () => {
    setError('');
    if (!navigator.geolocation) return setError(t('weather_loc_unsupported'));
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      },
      (err) => {
        setLocating(false);
        setError(err.code === 1 ? t('weather_loc_denied') : t('weather_loc_fail'));
      },
      { enableHighAccuracy: false, timeout: 15000 }
    );
  };

  return (
    <div className="container">
      <h1 className="title">{t('weather_title')}</h1>

      <div className="card">
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
          <label>{t('pf_division')}
            <select
              className="input"
              value={area.division}
              onChange={(e) => {
                const division = e.target.value;
                const first = getDistricts(division)[0];
                chooseArea({ division, district: first?.name || '', upazila: '' });
              }}
            >
              {bdLocations.map((d) => <option key={d.id} value={d.name}>{label(d)}</option>)}
            </select>
          </label>

          <label>{t('weather_district')}
            <select
              className="input"
              value={area.district}
              onChange={(e) => chooseArea({ ...area, district: e.target.value, upazila: '' })}
            >
              {getDistricts(area.division).map((d) => <option key={d.id} value={d.name}>{label(d)}</option>)}
            </select>
          </label>

          <label>{t('pf_upazila')}
            <select
              className="input"
              value={area.upazila}
              onChange={(e) => chooseArea({ ...area, upazila: e.target.value })}
            >
              <option value="">{t('weather_whole_district')}</option>
              {getUpazilas(area.division, area.district).map((u) => (
                <option key={u.id} value={u.name}>{label(u)}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="row">
          <button type="button" className="btn outline small" onClick={useMyLocation} disabled={locating}>
            {locating ? t('weather_locating') : t('weather_use_location')}
          </button>
          {coords && (
            <button type="button" className="btn outline small" onClick={() => setCoords(null)}>
              {t('weather_choose_area')}
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert" role="alert">{error}</div>}
      {loading && <Loader />}

      {data && !loading && (
        <>
          {data.alert && <div className="alert" style={{ fontSize: 19 }}>{data.alert}</div>}
          {data.upazilaNotFound && <div className="alert">{t('weather_fallback')}</div>}
          <div className="card">
            <p className="muted">{t('weather_now')} {data.place || data.district}</p>
            <p className="big-temp">{data.temp}°C</p>
            <p className="muted">{data.condition}</p>
            {coords && <p className="muted">{t('weather_gps_note')}</p>}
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
