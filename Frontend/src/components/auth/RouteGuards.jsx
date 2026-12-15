import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';

const RUTA_INICIO_POR_ROL = {
  Administrador: '/dashboard',
  Colaborador: '/dashboard',
  Auditor: '/dashboard',
  Cliente: '/cliente',
};

function obtenerRutaInicioPorRol(rol) {
  return RUTA_INICIO_POR_ROL[rol] || '/';
}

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
  if (!user) {
    return <Navigate to="/" replace />;
  }
  if (!roles.includes(user.rol)) {
    return <Navigate to={obtenerRutaInicioPorRol(user.rol)} replace />;
  }
  return children;
}

export function PublicOnlyRoute({ children }) {
  const { isAuthenticated, loading, user } = useAuth();
  if (loading) {
    return <LoadingScreen />;
  }
  if (isAuthenticated) {
    return <Navigate to={obtenerRutaInicioPorRol(user?.rol)} replace />;
  }
  return children;
}
