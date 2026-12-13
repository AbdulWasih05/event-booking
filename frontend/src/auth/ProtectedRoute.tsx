import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { rememberLocation } from './redirect';

/** Renders its child routes for a logged-in user. Anyone else goes to the login page. */
export function ProtectedRoute() {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={rememberLocation(location)} />;
  }
  return <Outlet />;
}
