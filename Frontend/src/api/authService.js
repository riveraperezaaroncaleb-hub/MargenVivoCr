import axiosClient, { setStoredToken } from './axiosClient';

export async function loginRequest({ email, password }) {
  const { data } = await axiosClient.post('/auth/login', {
    email,
    correo: email,
    password,
  });

  const token = data.token;
  const rawUser = data.user || data.usuario || {};
  const user = {
    id: rawUser.id ?? rawUser.id_usuario,
    nombre: rawUser.nombre ?? rawUser.nombre_completo,
    email: rawUser.email ?? rawUser.correo,
    id_empresa: rawUser.id_empresa,
    rol: rawUser.rol ?? rawUser.roles?.[0]?.nombre_rol ?? 'Colaborador',
  };

  if (token) {
    setStoredToken(token);
  }
  sessionStorage.setItem('mv_user', JSON.stringify(user));
  return { token, user };
}

export function logoutRequest() {
  setStoredToken(null);
  sessionStorage.removeItem('mv_user');
}

export async function getMeRequest() {
  const { data } = await axiosClient.get('/auth/me');
  const rawUser = data.user || data.usuario || {};
  return {
    id: rawUser.id ?? rawUser.id_usuario,
    nombre: rawUser.nombre ?? rawUser.nombre_completo,
    email: rawUser.email ?? rawUser.correo,
    id_empresa: rawUser.id_empresa,
    rol: data.rol_activo ?? rawUser.rol ?? rawUser.roles?.[0]?.nombre_rol ?? 'Colaborador',
  };
}
