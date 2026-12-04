import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../../context/authContextDefinition';
import { ProtectedRoute, RoleRoute } from './RouteGuards';

function renderConRuta({ auth, ruta, elemento }) {
  return render(
    <AuthContext.Provider value={{ login: () => {}, ...auth }}>
      <MemoryRouter initialEntries={[ruta]}>
        <Routes>
          <Route path="/" element={<h1>Pantalla de login</h1>} />
          <Route path="/dashboard" element={<h1>Dashboard</h1>} />
          <Route path="/usuarios" element={elemento} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('ProtectedRoute', () => {
  it('muestra el contenido cuando hay sesión', () => {
    renderConRuta({
      auth: { isAuthenticated: true, loading: false, user: { rol: 'Cliente' } },
      ruta: '/usuarios',
      elemento: <ProtectedRoute><p>Contenido privado</p></ProtectedRoute>,
    });
    expect(screen.getByText('Contenido privado')).toBeInTheDocument();
  });

  it('redirige al login cuando no hay sesión', () => {
    renderConRuta({
      auth: { isAuthenticated: false, loading: false, user: null },
      ruta: '/usuarios',
      elemento: <ProtectedRoute><p>Contenido privado</p></ProtectedRoute>,
    });
    expect(screen.getByText('Pantalla de login')).toBeInTheDocument();
    expect(screen.queryByText('Contenido privado')).not.toBeInTheDocument();
  });

  it('muestra la pantalla de carga mientras se valida la sesión', () => {
    renderConRuta({
      auth: { isAuthenticated: false, loading: true, user: null },
      ruta: '/usuarios',
      elemento: <ProtectedRoute><p>Contenido privado</p></ProtectedRoute>,
    });
    expect(screen.getByText('Cargando...')).toBeInTheDocument();
  });
});

describe('RoleRoute (guard de rol)', () => {
  const soloAdmin = (
    <RoleRoute roles={['Administrador']}>
      <p>Panel de usuarios</p>
    </RoleRoute>
  );

  it('permite entrar a un rol incluido en la lista', () => {
    renderConRuta({
      auth: { isAuthenticated: true, loading: false, user: { rol: 'Administrador' } },
      ruta: '/usuarios',
      elemento: soloAdmin,
    });
    expect(screen.getByText('Panel de usuarios')).toBeInTheDocument();
  });

  it('redirige al dashboard a un rol que no está en la lista', () => {
    renderConRuta({
      auth: { isAuthenticated: true, loading: false, user: { rol: 'Cliente' } },
      ruta: '/usuarios',
      elemento: soloAdmin,
    });
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Panel de usuarios')).not.toBeInTheDocument();
  });

  it('redirige al dashboard cuando no hay usuario cargado', () => {
    renderConRuta({
      auth: { isAuthenticated: false, loading: false, user: null },
      ruta: '/usuarios',
      elemento: soloAdmin,
    });
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });
});
