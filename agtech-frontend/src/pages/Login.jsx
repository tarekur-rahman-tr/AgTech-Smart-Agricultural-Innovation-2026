import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { login } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { saveSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) return setError('Enter your email and password.');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    setError(''); setLoading(true);
    try {
      saveSession(await login(form));
      navigate(location.state?.from || '/');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Check your details and try again.');
    } finally { setLoading(false); }
  };

  return (
    <div className="auth">
      <form className="card" onSubmit={submit} style={{ gap: 16 }} noValidate>
        <h1 className="title" style={{ fontSize: 32 }}>Welcome back</h1>
        <p className="muted">Log in to ask, share and trade.</p>
        {error && <div className="alert" role="alert">{error}</div>}
        <label>Email<input className="input" name="email" type="email" value={form.email} onChange={change} /></label>
        <label>Password<input className="input" name="password" type="password" value={form.password} onChange={change} /></label>
        <button className="btn" disabled={loading}>{loading ? 'Logging in…' : 'Login'}</button>
        <p className="muted" style={{ textAlign: 'center' }}>
          New farmer? <Link to="/register" style={{ color: 'var(--g9)', fontWeight: 600 }}>Create an account</Link>
        </p>
      </form>
    </div>
  );
}
