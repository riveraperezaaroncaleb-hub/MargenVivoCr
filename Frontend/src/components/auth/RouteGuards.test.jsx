import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../../context/authContextDefinition';
import { ProtectedRoute, RoleRoute } from './RouteGuards';
import Sidebar from '../layout/Sidebar';

function renderConRol({ rol, rutaInicial = '/dashboard' }) {
  const auth = {
    isAuthenticated: Boolean(rol),
    loading: false,
    user: rol ? { nombre: `Usuario ${rol}`, email: `${rol.toLowerCase()}@margenvivo.cr`, rol } : null,
    login: () => {},
    logout: () => {},
  };

  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[rutaInicial]}>
        <Sidebar />
        <Routes>
          <Route path="/" element={<h1>Inicio / Login</h1>} />

          {/* Administrador */}
          <Route path="/dashboard" element={<RoleRoute roles={['Administrador']}><h1>Panel Administrador</h1></RoleRoute>} />
          <Route path="/usuarios" element={<RoleRoute roles={['Administrador']}><h1>Gestión de Usuarios</h1></RoleRoute>} />
          <Route path="/empresa" element={<RoleRoute roles={['Administrador']}><h1>Empresa</h1></RoleRoute>} />
          <Route path="/configuracion" element={<RoleRoute roles={['Administrador']}><h1>Configuración</h1></RoleRoute>} />
          <Route path="/bitacora" element={<RoleRoute roles={['Administrador']}><h1>Bitácora</h1></RoleRoute>} />
          <Route path="/agentes-ia" element={<RoleRoute roles={['Administrador']}><h1>Agentes IA Completos</h1></RoleRoute>} />

          {/* Colaborador */}
          <Route path="/ventas" element={<RoleRoute roles={['Colaborador']}><h1>Módulo Ventas</h1></RoleRoute>} />
          <Route path="/compras" element={<RoleRoute roles={['Colaborador']}><h1>Módulo Compras</h1></RoleRoute>} />
          <Route path="/inventario" element={<RoleRoute roles={['Colaborador']}><h1>Módulo Inventario</h1></RoleRoute>} />
          <Route path="/gastos" element={<RoleRoute roles={['Colaborador']}><h1>Módulo Gastos</h1></RoleRoute>} />
          <Route path="/alertas" element={<RoleRoute roles={['Colaborador']}><h1>Módulo Alertas</h1></RoleRoute>} />

          {/* Cliente */}
          <Route path="/cliente" element={<RoleRoute roles={['Cliente']}><h1>Portal Cliente</h1></RoleRoute>} />
          <Route path="/catalogo" element={<RoleRoute roles={['Cliente']}><h1>Portal Catálogo</h1></RoleRoute>} />
          <Route path="/mis-compras" element={<RoleRoute roles={['Cliente']}><h1>Portal Mis Compras</h1></RoleRoute>} />
          <Route path="/asistente" element={<RoleRoute roles={['Cliente']}><h1>Portal Asistente</h1></RoleRoute>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('ProtectedRoute', () => {
  it('redirige al inicio cuando no hay sesión', () => {
    render(
      <AuthContext.Provider value={{ isAuthenticated: false, loading: false, user: null, login: () => {} }}>
        <MemoryRouter initialEntries={['/usuarios']}>
          <Routes>
            <Route path="/" element={<h1>Pantalla de login</h1>} />
            <Route path="/usuarios" element={<ProtectedRoute><p>Contenido privado</p></ProtectedRoute>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );
    expect(screen.getByText('Pantalla de login')).toBeInTheDocument();
  });
});

describe('Control de menú lateral y rutas por rol', () => {
  it('Administrador ve usuarios, empresa, configuración, bitácora y agentes completos y accede a /usuarios', () => {
    renderConRol({ rol: 'Administrador', rutaInicial: '/usuarios' });

    expect(screen.getByText('Gestión de Usuarios')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Usuarios' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Empresa' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Configuración' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bitácora' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Agentes IA' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ventas' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Catálogo' })).not.toBeInTheDocument();
  });

  it('Colaborador ve solo ventas, compras, inventario, gastos y alertas y es redirigido si intenta entrar a /configuracion o /usuarios', () => {
    renderConRol({ rol: 'Colaborador', rutaInicial: '/configuracion' });

    expect(screen.getByText('Módulo Ventas')).toBeInTheDocument();
    expect(screen.queryByText('Configuración')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ventas' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Compras' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Inventario' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Gastos' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Alertas' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Configuración' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Usuarios' })).not.toBeInTheDocument();
  });

  it('Cliente ve solo su portal (catálogo, sus compras y el asistente) y es redirigido si intenta entrar a /ventas o /usuarios', () => {
    renderConRol({ rol: 'Cliente', rutaInicial: '/ventas' });

    expect(screen.getByText('Portal Cliente')).toBeInTheDocument();
    expect(screen.queryByText('Módulo Ventas')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Catálogo' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mis compras' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Asistente' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ventas' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Configuración' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Usuarios' })).not.toBeInTheDocument();
  });
});
