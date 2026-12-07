import axiosClient, { resetCsrfToken } from './axiosClient';

function normalizarUsuario(rawUser = {}, rolActivo) {
  return {
    id: rawUser.id ?? rawUser.id_usuario,
    nombre: rawUser.nombre ?? rawUser.nombre_completo,
    email: rawUser.email ?? rawUser.correo,
    id_empresa: rawUser.id_empresa,
    // Ante un rol desconocido se asume el de menor privilegio; el backend es la autoridad final.
    rol: rolActivo ?? rawUser.rol ?? rawUser.roles?.[0]?.nombre_rol ?? 'Cliente',
  };
}

export async function loginRequest({ email, password }) {
  const { data } = await axiosClient.post('/auth/login', {
    email,
    correo: email,
    password,
  });
  return { user: normalizarUsuario(data.user || data.usuario || {}) };
}

// Segundo factor: contraseña + rostro. La prueba de vida también se valida en el backend.
export async function loginFacialRequest({ descriptor, correo, password, liveness }) {
  const { data } = await axiosClient.post('/auth/login-facial', { correo, password, descriptor, liveness });
  return { user: normalizarUsuario(data.user || data.usuario || {}) };
}

export async function logoutRequest() {
  await axiosClient.post('/auth/logout').catch(() => null);
  resetCsrfToken();
}

export async function getMeRequest() {
  const { data } = await axiosClient.get('/auth/me');
  return normalizarUsuario(data.user || data.usuario || {}, data.rol_activo);
}

export async function registerRequest(payload) {
  const { data } = await axiosClient.post('/auth/register', payload);
  return data.usuario || data.user;
}

export async function solicitarBajaRequest(payload) {
  const { data } = await axiosClient.post('/gobernanza/solicitud-baja', payload);
  return data;
}

export async function forgotPasswordRequest({ correo }) {
  const { data } = await axiosClient.post('/auth/recuperar-password', { correo });
  return data;
}

export async function resetPasswordRequest({ token, password }) {
  const { data } = await axiosClient.post('/auth/restablecer-password', { token, password });
  return data;
}
