
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { register, districts } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Register() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    district: districts[0],
    role: 'farmer'
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { saveSession } = useAuth();
  const navigate = useNavigate();

  const change = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const submit = async (e) => {
    e.preventDefault();

    if (!form.name || !form.email || !form.password) {
      return setError('Fill in your name, email and password.');
    }

    if (form.password.length < 6) {
      return setError('Password must be at least 6 characters.');
    }

    setError('');
    setLoading(true);

    try {
      saveSession(await register(form));
      navigate('/');
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Could not create the account. Try again.'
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
          Create your account
        </h1>

        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}

        <label>
          Full name
          <input
            className="input"
            name="name"
            value={form.name}
            onChange={change}
          />
        </label>

        <label>
          Email
          <input
            className="input"
            name="email"
            type="email"
            value={form.email}
            onChange={change}
          />
        </label>

        <label>
          Phone
          <input
            className="input"
            name="phone"
            value={form.phone}
            onChange={change}
          />
        </label>

        <label>
          District
          <select
            className="input"
            name="district"
            value={form.district}
            onChange={change}
          >
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>

        <label>
          Account Type
          <select
            className="input"
            name="role"
            value={form.role}
            onChange={change}
          >
            <option value="farmer">Farmer</option>
            <option value="agronomist">
              Agronomist / Agricultural Expert
            </option>
            <option value="business">
              Agricultural Business
            </option>
          </select>
        </label>

        <label>
          Password
          <input
            className="input"
            name="password"
            type="password"
            value={form.password}
            onChange={change}
          />
        </label>

        <button className="btn" disabled={loading}>
          {loading ? 'Creating…' : 'Create account'}
        </button>

        <p className="muted" style={{ textAlign: 'center' }}>
          Already have an account?{' '}
          <Link
            to="/login"
            style={{ color: 'var(--g9)', fontWeight: 600 }}
          >
            Login
          </Link>
        </p>
      </form>
    </div>
  );
}
