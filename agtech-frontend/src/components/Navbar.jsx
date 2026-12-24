
import { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useLang } from '../i18n/LanguageContext.jsx';

const links = [
  ['/', 'nav_home'],
  ['/community', 'nav_community'],
  ['/diseases', 'nav_diseases'],
  ['/ask-expert', 'nav_ask'],
  ['/ai-detection', 'nav_detect'],
  ['/marketplace', 'nav_market'],
  ['/weather', 'nav_weather'],
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const { t, toggle } = useLang();
  const navigate = useNavigate();

  const close = () => setOpen(false);

  const handleLogout = () => {
    logout();
    close();
    navigate('/login', { replace: true });
  };

  return (
    <header className="nav">
      <Link to={user ? '/' : '/login'} className="logo" onClick={close}>
        AgTech
      </Link>

      <button
        className="menu-btn"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {t('nav_menu')}
      </button>

      <nav
        className={'nav-links' + (open ? ' open' : '')}
        aria-label="Main"
      >
        {user ? (
          <>
            {links.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={close}
              >
                {t(label)}
              </NavLink>
            ))}

            {user.role === 'admin' && (
              <NavLink to="/admin" onClick={close}>
                {t('nav_admin')}
              </NavLink>
            )}

            <NavLink to="/profile" onClick={close}>
              {t('nav_profile')}
            </NavLink>

            <button
              className="btn small outline"
              onClick={handleLogout}
            >
              {t('nav_logout')}
            </button>
          </>
        ) : (
          <>
            <Link
              to="/login"
              className="btn small"
              onClick={close}
            >
              {t('nav_login')}
            </Link>

            <Link
              to="/register"
              className="btn small outline"
              onClick={close}
            >
              {t('nav_register')}
            </Link>
          </>
        )}
        <button className="btn small outline" onClick={toggle} aria-label="Change language">
          {t('lang_switch')}
        </button>
      </nav>
    </header>
  );
}
