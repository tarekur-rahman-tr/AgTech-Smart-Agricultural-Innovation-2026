
import { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const links = [
  ['/', 'Home'],
  ['/community', 'Community'],
  ['/diseases', 'Diseases'],
  ['/ask-expert', 'Ask Expert'],
  ['/ai-detection', 'AI Detection'],
  ['/marketplace', 'Marketplace'],
  ['/weather', 'Weather'],
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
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
        Menu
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
                {label}
              </NavLink>
            ))}

            <NavLink to="/profile" onClick={close}>
              Profile
            </NavLink>

            <button
              className="btn small outline"
              onClick={handleLogout}
            >
              Logout
            </button>
          </>
        ) : (
          <>
            <Link
              to="/login"
              className="btn small"
              onClick={close}
            >
              Login
            </Link>

            <Link
              to="/register"
              className="btn small outline"
              onClick={close}
            >
              Register
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}
