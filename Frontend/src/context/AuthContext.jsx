import { useEffect, useState } from 'react';
import {
  getMeRequest,
  loginFacialRequest,
  loginRequest,
  logoutRequest,
  registerRequest,
} from '../api/authService';
import { AuthContext } from './authContextDefinition';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let activo = true;
    getMeRequest()
      .then((me) => {
        if (activo) setUser(me);
      })
      .catch(() => {
        if (activo) setUser(null);
      })
      .finally(() => {
        if (activo) setLoading(false);
      });
    return () => {
      activo = false;
    };
  }, []);

  const login = async (credenciales) => {
    const { user: usuario } = await loginRequest(credenciales);
    setUser(usuario);
    return usuario;
  };

  const loginFacial = async ({ descriptor, correo, password, liveness }) => {
    const { user: usuario } = await loginFacialRequest({ descriptor, correo, password, liveness });
    setUser(usuario);
    return usuario;
  };

  const register = async (datos) => registerRequest(datos);

  const logout = async () => {
    await logoutRequest();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, loginFacial, register, logout, isAuthenticated: Boolean(user) }}
    >
      {children}
    </AuthContext.Provider>
  );
}
