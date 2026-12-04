
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children, roles = [] }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  const hasAccess =
    user.role === 'admin' ||
    roles.length === 0 ||
    roles.includes(user.role);

  if (!hasAccess) {
    return <Navigate to="/" replace />;
  }

  return children;
}
