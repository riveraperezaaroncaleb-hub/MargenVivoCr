import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/authContextDefinition';
import { ThemeContext } from '../context/ThemeContext';
import LoginPage from './LoginPage';

vi.mock('../components/shared/AnimatedOrbsBackground', () => ({ default: () => null }));

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('react-hot-toast', () => ({ default: toastMock }));
const navigateMock = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => navigateMock };
});

function renderLogin(login) {
  return render(
    <AuthContext.Provider value={{ login, isAuthenticated: false, loading: false, user: null }}>
      <ThemeContext.Provider value={{ isDark: false, toggleTheme: () => {} }}>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </ThemeContext.Provider>
    </AuthContext.Provider>
  );
}

function completarFormulario(usuario, password) {
  fireEvent.change(screen.getByLabelText(/Usuario/i), { target: { value: usuario } });
  fireEvent.change(screen.getByLabelText(/Contraseña/i), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: /Iniciar sesión/i }));
}

describe('LoginPage', () => {
  beforeEach(() => {
    toastMock.success.mockReset();
    toastMock.error.mockReset();
    navigateMock.mockReset();
  });

  it('muestra el formulario de usuario y contraseña', () => {
    renderLogin(vi.fn());
    expect(screen.getByLabelText(/Usuario/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Contraseña/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Iniciar sesión/i })).toBeInTheDocument();
  });

  it('inicia sesión con el usuario admin usando el correo interno y limpia espacios', async () => {
    const login = vi.fn().mockResolvedValue({ rol: 'Administrador' });
    renderLogin(login);

    completarFormulario(' admin ', ' clave-de-prueba ');

    await waitFor(() =>
      expect(login).toHaveBeenCalledWith({
        email: 'admin@margenvivo.cr',
        password: 'clave-de-prueba',
      })
    );
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/dashboard'));
  });

  it('acepta el usuario corto de cada rol como login general', async () => {
    const login = vi.fn().mockResolvedValue({ rol: 'Colaborador' });
    renderLogin(login);

    completarFormulario('colaborador', 'clave-de-prueba');

    await waitFor(() =>
      expect(login).toHaveBeenCalledWith({
        email: 'colaborador@margenvivo.cr',
        password: 'clave-de-prueba',
      })
    );
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/dashboard'));
  });

  it('muestra error cuando el backend no responde', async () => {
    const login = vi.fn().mockRejectedValue(new Error('Network Error'));
    renderLogin(login);

    completarFormulario('admin', 'clave-cualquiera');

    await waitFor(() => expect(toastMock.error).toHaveBeenCalled());
    expect(toastMock.error.mock.calls[0][0]).toMatch(/Backend no disponible/);
  });

  it('muestra error con credenciales inválidas', async () => {
    const login = vi.fn().mockRejectedValue({ response: { status: 401, data: {} } });
    renderLogin(login);

    completarFormulario('admin', 'clave-incorrecta');

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('Usuario o contraseña incorrectos'));
    expect(navigateMock).not.toHaveBeenCalled();
  });
});
