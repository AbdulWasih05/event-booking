import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './AuthContext';

/**
 * Renders its child routes for an ADMIN and sends everyone else to the events page.
 * Nest it inside ProtectedRoute. It only decides what to show: the server enforces the role (BR-9).
 */
export function AdminRoute() {
  const { user } = useAuth();

  if (user?.role !== 'ADMIN') {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}
