import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let authTokenMemory = null;

export function setAuthToken(token) {
  authTokenMemory = token || null;
}

function getCookie(name) {
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
}

api.interceptors.request.use(async (config) => {
  if (authTokenMemory) {
    config.headers.Authorization = `Bearer ${authTokenMemory}`;
  }

  const method = (config.method || 'get').toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    let csrf = getCookie('csrf_token');
    if (!csrf) {
      try {
        const res = await axios.get('/api/auth/csrf-token', { withCredentials: true });
        csrf = res.data?.csrfToken;
      } catch {
        // Ignorar si falla
      }
    }
    if (csrf) {
      config.headers['X-CSRF-Token'] = csrf;
    }
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      setAuthToken(null);
      window.dispatchEvent(new CustomEvent('mv:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export default api;
