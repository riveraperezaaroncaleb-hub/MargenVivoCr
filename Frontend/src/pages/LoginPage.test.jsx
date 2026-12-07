import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/authContextDefinition';
import { ThemeContext } from '../context/ThemeContext';
import LoginPage from './LoginPage';

// El modal facial y el fondo animado dependen de cámara/canvas; no son objeto de esta prueba.
vi.mock('../components/auth/FacialLoginModal', () => ({ default: () => null }));
vi.mock('../components/shared/AnimatedOrbsBackground', () => ({ default: () => null }));

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('react-hot-toast', () => ({ default: toastMock }));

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
  });

  it('envía correo y contraseña al método login del contexto', async () => {
    const login = vi.fn().mockResolvedValue({});
    const { container } = renderLogin(login);

    fireEvent.change(container.querySelector('#correo'), { target: { value: 'ana@empresa.cr' } });
    fireEvent.change(container.querySelector('#contrasena'), { target: { value: 'Clave-Segura-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar al Panel' }));

    await waitFor(() => expect(login).toHaveBeenCalledWith({ email: 'ana@empresa.cr', password: 'Clave-Segura-1' }));
    await waitFor(() => expect(toastMock.success).toHaveBeenCalled());
  });

  it('muestra mensaje de credenciales incorrectas ante un 401', async () => {
    const login = vi.fn().mockRejectedValue({ response: { status: 401, data: {} } });
    const { container } = renderLogin(login);

    fireEvent.change(container.querySelector('#correo'), { target: { value: 'x@y.cr' } });
    fireEvent.change(container.querySelector('#contrasena'), { target: { value: 'mala' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar al Panel' }));

    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith('Correo o contraseña incorrectos, o cuenta sin acceso')
    );
  });

  it('informa backend no disponible cuando no hay respuesta', async () => {
    const login = vi.fn().mockRejectedValue(new Error('Network Error'));
    const { container } = renderLogin(login);

    fireEvent.change(container.querySelector('#correo'), { target: { value: 'x@y.cr' } });
    fireEvent.change(container.querySelector('#contrasena'), { target: { value: 'algo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar al Panel' }));

    await waitFor(() => expect(toastMock.error).toHaveBeenCalled());
    expect(toastMock.error.mock.calls[0][0]).toMatch(/Backend no disponible/);
  });
});
