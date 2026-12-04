import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import { AccessibilityProvider } from './context/AccessibilityContext';
import AccessibilityToolbar from './components/shared/AccessibilityToolbar';
import SplashLoader from './components/shared/SplashLoader';
import ThemeProvider from './context/ThemeProvider';
import MainLayout from './components/layout/MainLayout';
import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import RegisterPage from './pages/RegisterPage';
import PerfilPage from './pages/PerfilPage';
import PrivacidadPage from './pages/PrivacidadPage';
import TerminosPage from './pages/TerminosPage';
import EmpresaPage from './pages/EmpresaPage';
import DiferenciaPage from './pages/DiferenciaPage';
import SolucionesPage from './pages/SolucionesPage';
import SeguridadPage from './pages/SeguridadPage';
import LandingPage from './pages/LandingPage';
import DashboardPage from './pages/DashboardPage';
import InventarioPage from './pages/InventarioPage';
import ComprasPage from './pages/ComprasPage';
import VentasPage from './pages/VentasPage';
import GastosPage from './pages/GastosPage';
import ContactosPage from './pages/ContactosPage';
import AgentesIaPage from './pages/AgentesIaPage';
import UsuariosPage from './pages/UsuariosPage';
import ReconocimientoFacialPage from './pages/ReconocimientoFacialPage';

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
      Cargando...
    </div>
  );
}

function ProtectedRoute({ children }) {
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
function RoleRoute({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <LoadingScreen />;
  }
  if (!user || !roles.includes(user.rol)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

const ROLES_GESTION = ['Administrador', 'Colaborador', 'Auditor'];

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return <LoadingScreen />;
  }
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <AccessibilityProvider>
        <AuthProvider>
          <a href="#contenido-principal" className="skip-link">
            Saltar al contenido principal
          </a>
          <SplashLoader />
          <Toaster position="top-right" />
          <AccessibilityToolbar />
          <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={
              <PublicOnlyRoute>
                <LandingPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <LoginPage />
              </PublicOnlyRoute>
            }
          />

          <Route path="/recuperar-password" element={<ForgotPasswordPage />} />
          <Route path="/restablecer-password" element={<ResetPasswordPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/privacidad" element={<PrivacidadPage />} />
          <Route path="/terminos" element={<TerminosPage />} />
          <Route path="/nosotros" element={<EmpresaPage />} />
          <Route path="/diferencia" element={<DiferenciaPage />} />
          <Route path="/soluciones" element={<SolucionesPage />} />
          <Route path="/seguridad" element={<SeguridadPage />} />

          <Route element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
            <Route path="/perfil" element={<PerfilPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/inventario" element={<RoleRoute roles={ROLES_GESTION}><InventarioPage /></RoleRoute>} />
            <Route path="/compras" element={<RoleRoute roles={ROLES_GESTION}><ComprasPage /></RoleRoute>} />
            <Route path="/ventas" element={<RoleRoute roles={ROLES_GESTION}><VentasPage /></RoleRoute>} />
            <Route path="/gastos" element={<RoleRoute roles={ROLES_GESTION}><GastosPage /></RoleRoute>} />
            <Route path="/contactos" element={<RoleRoute roles={ROLES_GESTION}><ContactosPage /></RoleRoute>} />
            <Route path="/agentes-ia" element={<AgentesIaPage />} />
            <Route path="/reconocimiento-facial" element={<RoleRoute roles={['Administrador', 'Colaborador']}><ReconocimientoFacialPage /></RoleRoute>} />
            <Route path="/usuarios" element={<RoleRoute roles={['Administrador']}><UsuariosPage /></RoleRoute>} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </BrowserRouter>
        </AuthProvider>
      </AccessibilityProvider>
    </ThemeProvider>
  );
}
