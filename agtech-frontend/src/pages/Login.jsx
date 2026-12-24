import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { login } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLang } from '../i18n/LanguageContext.jsx';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { saveSession } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const location = useLocation();

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) return setError(t('login_err_empty'));
    if (form.password.length < 6) return setError(t('login_err_short'));
    setError(''); setLoading(true);
    try {
      saveSession(await login(form));
      navigate(location.state?.from || '/');
    } catch (err) {
      setError(err.response?.data?.message || t('login_err_failed'));
    } finally { setLoading(false); }
  };

  return (
    <div className="auth">
      <form className="card" onSubmit={submit} style={{ gap: 16 }} noValidate>
        <h1 className="title" style={{ fontSize: 32 }}>{t('login_title')}</h1>
        <p className="muted">{t('login_sub')}</p>
        {error && <div className="alert" role="alert">{error}</div>}
        <label>{t('login_email')}<input className="input" name="email" type="email" value={form.email} onChange={change} /></label>
        <label>{t('login_password')}<input className="input" name="password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={change} /></label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 400 }}>
          <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} style={{ width: 'auto' }} />
          {t('login_show')}
        </label>
        <button className="btn" disabled={loading}>{loading ? t('login_btn_busy') : t('login_btn')}</button>
        <p className="muted" style={{ textAlign: 'center' }}>
          {t('login_new')} <Link to="/register" style={{ color: 'var(--g9)', fontWeight: 600 }}>{t('login_create')}</Link>
        </p>
      </form>
    </div>
  );
}
