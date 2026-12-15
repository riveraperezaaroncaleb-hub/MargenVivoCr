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

describe('LoginPage', () => {
  beforeEach(() => {
    toastMock.success.mockReset();
    toastMock.error.mockReset();
    navigateMock.mockReset();
    vi.stubEnv('VITE_DEMO_PASSWORD', 'DemoMargenVivo2026!');
  });

  it('muestra un botón por panel', () => {
    renderLogin(vi.fn());
    expect(screen.getByRole('button', { name: /Administrador/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Colaborador/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Auditor/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cliente/i })).toBeInTheDocument();
  });

  it('entra al panel seleccionado con credenciales demo', async () => {
    const login = vi.fn().mockResolvedValue({ rol: 'Colaborador' });
    renderLogin(login);

    fireEvent.click(screen.getByRole('button', { name: /Colaborador/i }));

    await waitFor(() =>
      expect(login).toHaveBeenCalledWith({ email: 'colaborador@margenvivo.cr', password: 'DemoMargenVivo2026!' })
    );
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/dashboard'));
  });

  it('muestra error cuando el backend no responde', async () => {
    const login = vi.fn().mockRejectedValue(new Error('Network Error'));
    renderLogin(login);

    fireEvent.click(screen.getByRole('button', { name: /Administrador/i }));

    await waitFor(() => expect(toastMock.error).toHaveBeenCalled());
    expect(toastMock.error.mock.calls[0][0]).toMatch(/Backend no disponible/);
  });
});
