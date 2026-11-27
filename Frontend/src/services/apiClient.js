/**
 * Cliente HTTP seguro (OWASP A01/A03/A04):
 * - Usa cookies HttpOnly (credentials: 'include'), nunca localStorage para tokens.
 * - Adjunta automáticamente X-CSRF-Token en métodos que modifican estado.
 */

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function getCookie(name) {
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
}

export async function ensureCsrfToken() {
  let token = getCookie('csrf_token');
  if (!token) {
    const res = await fetch('/api/auth/csrf-token', { credentials: 'include' });
    if (res.ok) {
      const data = await res.json();
      token = data.csrfToken;
    }
  }
  return token;
}

export async function apiRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (!SAFE_METHODS.has(method)) {
    const csrfToken = await ensureCsrfToken();
    if (csrfToken) {
      headers['X-CSRF-Token'] = csrfToken;
    }
  }

  const response = await fetch(path, {
    ...options,
    method,
    headers,
    credentials: 'include',
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Error en la solicitud');
  }
  return data;
}
