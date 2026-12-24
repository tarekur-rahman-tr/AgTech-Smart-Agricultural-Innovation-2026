
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { register } from '../services/api.js';
import bdLocations from '../data/bdLocations.json';
import { useAuth } from '../context/AuthContext.jsx';
import { useLang } from '../i18n/LanguageContext.jsx';

// Bangladesh address dropdowns: division > district > upazila > union
const getDistricts = (division) =>
  bdLocations.find((d) => d.name === division)?.districts || [];
const getUpazilas = (division, district) =>
  getDistricts(division).find((d) => d.name === district)?.upazilas || [];
const getUnions = (division, district, upazila) =>
  getUpazilas(division, district).find((u) => u.name === upazila)?.unions || [];
const locationLabel = (item) => `${item.name} / ${item.bn_name}`;

export default function Register() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    division: '',
    district: '',
    upazila: '',
    union_name: '',
    village: '',
    role: 'farmer'
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const { saveSession } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();

  const change = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const submit = async (e) => {
    e.preventDefault();

    if (!form.name || !form.email || !form.password) {
      return setError(t('reg_err_empty'));
    }

    if (!form.division || !form.district) {
      return setError(t('reg_err_location'));
    }

    if (form.password.length < 8) {
      return setError(t('reg_err_8'));
    }

    if (!/[A-Za-z]/.test(form.password)) {
      return setError(t('reg_err_letter'));
    }

    if (!/[0-9]/.test(form.password)) {
      return setError(t('reg_err_number'));
    }

    setError('');
    setLoading(true);

    try {
      saveSession(await register(form));
      navigate('/');
    } catch (err) {
      setError(
        err.response?.data?.message ||
        t('reg_err_failed')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth">
      <form
        className="card"
        onSubmit={submit}
        style={{ gap: 14 }}
        noValidate
      >
        <h1 className="title" style={{ fontSize: 32 }}>
          {t('reg_title')}
        </h1>

        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}

        <label>
          {t('reg_name')}
          <input
            className="input"
            name="name"
            value={form.name}
            onChange={change}
          />
        </label>

        <label>
          {t('login_email')}
          <input
            className="input"
            name="email"
            type="email"
            value={form.email}
            onChange={change}
          />
        </label>

        <label>
          {t('reg_phone')}
          <input
            className="input"
            name="phone"
            value={form.phone}
            onChange={change}
          />
        </label>

        <h3 style={{ fontSize: 18, margin: '4px 0 0' }}>{t('reg_location')}</h3>

        <label>
          {t('pf_division')}
          <select
            className="input"
            value={form.division}
            onChange={(e) => setForm({ ...form, division: e.target.value, district: '', upazila: '', union_name: '' })}
          >
            <option value="">{t('pf_select_division')}</option>
            {bdLocations.map((d) => (
              <option key={d.id} value={d.name}>{locationLabel(d)}</option>
            ))}
          </select>
        </label>

        <label>
          {t('reg_district')}
          <select
            className="input"
            value={form.district}
            disabled={!form.division}
            onChange={(e) => setForm({ ...form, district: e.target.value, upazila: '', union_name: '' })}
          >
            <option value="">{t('pf_select_district')}</option>
            {getDistricts(form.division).map((d) => (
              <option key={d.id} value={d.name}>{locationLabel(d)}</option>
            ))}
          </select>
        </label>

        <label>
          {t('pf_upazila')}
          <select
            className="input"
            value={form.upazila}
            disabled={!form.district}
            onChange={(e) => setForm({ ...form, upazila: e.target.value, union_name: '' })}
          >
            <option value="">{t('pf_select_upazila')}</option>
            {getUpazilas(form.division, form.district).map((u) => (
              <option key={u.id} value={u.name}>{locationLabel(u)}</option>
            ))}
          </select>
        </label>

        <label>
          {t('pf_union')}
          <select
            className="input"
            value={form.union_name}
            disabled={!form.upazila}
            onChange={(e) => setForm({ ...form, union_name: e.target.value })}
          >
            <option value="">{t('pf_select_union')}</option>
            {getUnions(form.division, form.district, form.upazila).map((u) => (
              <option key={u.id} value={u.name}>{locationLabel(u)}</option>
            ))}
          </select>
        </label>

        <label>
          {t('pf_village')}
          <input
            className="input"
            name="village"
            placeholder={t('reg_village_ph')}
            value={form.village}
            onChange={change}
          />
        </label>

        <label>
          {t('reg_role')}
          <select
            className="input"
            name="role"
            value={form.role}
            onChange={change}
          >
            <option value="farmer">{t('reg_farmer')}</option>
            <option value="agronomist">
              {t('reg_agronomist')}
            </option>
            <option value="business">
              {t('reg_business')}
            </option>
          </select>
        </label>

        <label>
          {t('login_password')}
          <input
            className="input"
            name="password"
            type={showPassword ? 'text' : 'password'}
            value={form.password}
            onChange={change}
          />
        </label>

        <p className="muted" style={{ fontSize: 14, margin: 0 }}>
          {t('reg_rules')}
        </p>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 400 }}>
          <input
            type="checkbox"
            checked={showPassword}
            onChange={(e) => setShowPassword(e.target.checked)}
            style={{ width: 'auto' }}
          />
          {t('login_show')}
        </label>

        <button className="btn" disabled={loading}>
          {loading ? t('reg_btn_busy') : t('reg_btn')}
        </button>

        <p className="muted" style={{ textAlign: 'center' }}>
          {t('reg_have')}{' '}
          <Link
            to="/login"
            style={{ color: 'var(--g9)', fontWeight: 600 }}
          >
            {t('nav_login')}
          </Link>
        </p>
      </form>
    </div>
  );
}
