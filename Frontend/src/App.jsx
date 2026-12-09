import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageProvider';
import { ProtectedRoute, PublicOnlyRoute, RoleRoute } from './components/auth/RouteGuards';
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
import GastosAlertasPage from './pages/GastosAlertasPage';
import CatalogoPage from './pages/CatalogoPage';
import ContactosPage from './pages/ContactosPage';
import AgentesIaPage from './pages/AgentesIaPage';
import UsuariosPage from './pages/UsuariosPage';
import BitacoraPage from './pages/BitacoraPage';
import ReconocimientoFacialPage from './pages/ReconocimientoFacialPage';
import CentroOpcionesRol from './components/shared/CentroOpcionesRol';
import ModuloFuncionalPage from './pages/ModuloFuncionalPage';
import ReportesAutomaticosPage from './pages/ReportesAutomaticosPage';
import PortalClientePage from './pages/PortalClientePage';

const ROLES_GESTION = ['Administrador', 'Colaborador', 'Auditor'];

export default function App() {
  return (
    <ThemeProvider>
      <AccessibilityProvider>
        <LanguageProvider>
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
            {/* Administrador */}
            <Route path="/dashboard" element={<RoleRoute roles={['Administrador']}><DashboardPage /></RoleRoute>} />
            <Route path="/kpis" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="kpis" /></RoleRoute>} />
            <Route path="/flujo-caja" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="flujo" /></RoleRoute>} />
            <Route path="/simulador-cambiario" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="simulador" /></RoleRoute>} />
            <Route path="/bccr" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="bccr" /></RoleRoute>} />
            <Route path="/politicas-cabys" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="cabys" /></RoleRoute>} />
            <Route path="/overrides-cambiarios" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="overrides" /></RoleRoute>} />
            <Route path="/cliente" element={<RoleRoute roles={['Cliente']}><PortalClientePage /></RoleRoute>} />
            <Route path="/perfil" element={<PerfilPage />} />
            <Route path="/usuarios" element={<RoleRoute roles={['Administrador']}><UsuariosPage /></RoleRoute>} />
            <Route path="/roles-permisos" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="roles" /></RoleRoute>} />
            <Route path="/empresa" element={<RoleRoute roles={['Administrador']}><EmpresaPage /></RoleRoute>} />
            <Route path="/sucursales" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="sucursales" /></RoleRoute>} />
            <Route path="/turnos-caja" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="turnos" /></RoleRoute>} />
            <Route path="/composicion-items" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="composicion" /></RoleRoute>} />
            <Route path="/webhooks-n8n" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="n8n" /></RoleRoute>} />
            <Route path="/integraciones" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="integraciones" /></RoleRoute>} />
            <Route path="/reportes-automaticos" element={<RoleRoute roles={['Administrador']}><ReportesAutomaticosPage /></RoleRoute>} />
            <Route path="/configuracion" element={<RoleRoute roles={['Administrador']}><PerfilPage /></RoleRoute>} />
            <Route path="/bitacora" element={<RoleRoute roles={['Administrador']}><BitacoraPage /></RoleRoute>} />
            <Route path="/auditoria-accesos" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="auditoria_accesos" /></RoleRoute>} />
            <Route path="/historial-ia" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="historial_ia" /></RoleRoute>} />
            <Route path="/consentimientos" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="consentimientos" /></RoleRoute>} />
            <Route path="/solicitudes-baja" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="solicitudes_baja" /></RoleRoute>} />
            <Route path="/agentes-ia" element={<RoleRoute roles={['Administrador']}><AgentesIaPage /></RoleRoute>} />
            <Route path="/ag01-facturas" element={<RoleRoute roles={['Administrador']}><AgentesIaPage /></RoleRoute>} />
            <Route path="/borradores-factura" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="borradores_factura" /></RoleRoute>} />
            <Route path="/memorias-ia" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="memorias_ia" /></RoleRoute>} />
            <Route path="/documentos-rag" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="documentos_rag" /></RoleRoute>} />
            <Route path="/reconocimiento-facial" element={<RoleRoute roles={['Administrador']}><ReconocimientoFacialPage /></RoleRoute>} />
            <Route path="/admin-ventas" element={<RoleRoute roles={['Administrador']}><VentasPage /></RoleRoute>} />
            <Route path="/admin-compras" element={<RoleRoute roles={['Administrador']}><ComprasPage /></RoleRoute>} />
            <Route path="/consulta-hacienda" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="hacienda" /></RoleRoute>} />
            <Route path="/admin-inventario" element={<RoleRoute roles={['Administrador']}><InventarioPage /></RoleRoute>} />
            <Route path="/stock-bajo" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="stock_bajo" /></RoleRoute>} />
            <Route path="/valuacion-cpp" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="cpp" /></RoleRoute>} />
            <Route path="/admin-gastos" element={<RoleRoute roles={['Administrador']}><GastosPage /></RoleRoute>} />
            <Route path="/admin-alertas" element={<RoleRoute roles={['Administrador']}><GastosAlertasPage /></RoleRoute>} />
            <Route path="/alertas-criticas" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="alertas_criticas" /></RoleRoute>} />
            <Route path="/alertas-resueltas" element={<RoleRoute roles={['Administrador']}><ModuloFuncionalPage modulo="alertas_resueltas" /></RoleRoute>} />
            <Route path="/admin-catalogo" element={<RoleRoute roles={['Administrador']}><CatalogoPage /></RoleRoute>} />
            <Route path="/admin-contactos" element={<RoleRoute roles={['Administrador']}><ContactosPage /></RoleRoute>} />
            <Route path="/herramientas-admin" element={<RoleRoute roles={['Administrador']}><CentroOpcionesRol /></RoleRoute>} />

            {/* Colaborador */}
            <Route path="/ventas" element={<RoleRoute roles={['Colaborador']}><VentasPage /></RoleRoute>} />
            <Route path="/compras" element={<RoleRoute roles={['Colaborador']}><ComprasPage /></RoleRoute>} />
            <Route path="/colaborador-hacienda" element={<RoleRoute roles={['Colaborador']}><ModuloFuncionalPage modulo="hacienda" /></RoleRoute>} />
            <Route path="/colaborador-turnos" element={<RoleRoute roles={['Colaborador']}><ModuloFuncionalPage modulo="turnos" /></RoleRoute>} />
            <Route path="/inventario" element={<RoleRoute roles={['Colaborador']}><InventarioPage /></RoleRoute>} />
            <Route path="/colaborador-stock-bajo" element={<RoleRoute roles={['Colaborador']}><ModuloFuncionalPage modulo="stock_bajo" /></RoleRoute>} />
            <Route path="/colaborador-cpp" element={<RoleRoute roles={['Colaborador']}><ModuloFuncionalPage modulo="cpp" /></RoleRoute>} />
            <Route path="/gastos" element={<RoleRoute roles={['Colaborador']}><GastosPage /></RoleRoute>} />
            <Route path="/alertas" element={<RoleRoute roles={['Colaborador']}><GastosAlertasPage /></RoleRoute>} />
            <Route path="/colaborador-alertas-criticas" element={<RoleRoute roles={['Colaborador']}><ModuloFuncionalPage modulo="alertas_criticas" /></RoleRoute>} />
            <Route path="/colaborador-alertas-resueltas" element={<RoleRoute roles={['Colaborador']}><ModuloFuncionalPage modulo="alertas_resueltas" /></RoleRoute>} />
            <Route path="/extractor-facturas" element={<RoleRoute roles={['Colaborador']}><AgentesIaPage /></RoleRoute>} />
            <Route path="/colaborador-borradores" element={<RoleRoute roles={['Colaborador']}><ModuloFuncionalPage modulo="borradores_factura" /></RoleRoute>} />
            <Route path="/contactos" element={<RoleRoute roles={['Colaborador']}><ContactosPage /></RoleRoute>} />
            <Route path="/colaborador-reportes" element={<RoleRoute roles={['Colaborador']}><ReportesAutomaticosPage /></RoleRoute>} />
            <Route path="/herramientas-colaborador" element={<RoleRoute roles={['Colaborador']}><CentroOpcionesRol /></RoleRoute>} />

            {/* Cliente */}
            <Route path="/catalogo" element={<RoleRoute roles={['Cliente']}><CatalogoPage /></RoleRoute>} />
            <Route path="/cliente-ofertas" element={<RoleRoute roles={['Cliente']}><ModuloFuncionalPage modulo="cliente_ofertas" /></RoleRoute>} />
            <Route path="/mis-compras" element={<RoleRoute roles={['Cliente']}><ComprasPage /></RoleRoute>} />
            <Route path="/cliente-comprobantes" element={<RoleRoute roles={['Cliente']}><ModuloFuncionalPage modulo="cliente_comprobantes" /></RoleRoute>} />
            <Route path="/asistente" element={<RoleRoute roles={['Cliente']}><AgentesIaPage /></RoleRoute>} />
            <Route path="/cliente-documentos" element={<RoleRoute roles={['Cliente']}><ModuloFuncionalPage modulo="documentos_rag" /></RoleRoute>} />
            <Route path="/mi-perfil" element={<RoleRoute roles={['Cliente']}><PerfilPage /></RoleRoute>} />
            <Route path="/cliente-reportes" element={<RoleRoute roles={['Cliente']}><ReportesAutomaticosPage /></RoleRoute>} />
            <Route path="/portal-cliente" element={<RoleRoute roles={['Cliente']}><CentroOpcionesRol /></RoleRoute>} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </BrowserRouter>
        </AuthProvider>
        </LanguageProvider>
      </AccessibilityProvider>
    </ThemeProvider>
  );
}
