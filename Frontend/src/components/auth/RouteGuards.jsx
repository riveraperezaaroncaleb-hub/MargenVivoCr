import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';

export function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
      Cargando...
    </div>
  );
}

export function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return <LoadingScreen />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return children;
}

// Guard de rol en frontend (UX). La autorización real la aplica el backend con authorizeRoles.
export function RoleRoute({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <LoadingScreen />;
  }
  if (!user || !roles.includes(user.rol)) {
    const destino = user?.rol === 'Cliente' ? '/cliente' : '/dashboard';
    return <Navigate to={destino} replace />;
  }
  return children;
}

export function PublicOnlyRoute({ children }) {
  const { user, isAuthenticated, loading } = useAuth();
  if (loading) {
    return <LoadingScreen />;
  }
  if (isAuthenticated) {
    return <Navigate to={user?.rol === 'Cliente' ? '/cliente' : '/dashboard'} replace />;
  }
  return children;
}
