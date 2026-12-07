import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || '/api';
const CSRF_ENDPOINT = `${BASE_URL.replace(/\/$/, '')}/auth/csrf-token`;
const SAFE_METHODS = new Set(['get', 'head', 'options']);

const axiosClient = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let csrfTokenPromise = null;

export function resetCsrfToken() {
  csrfTokenPromise = null;
}

function ensureCsrfToken() {
  if (!csrfTokenPromise) {
    csrfTokenPromise = axios
      .get(CSRF_ENDPOINT, { withCredentials: true, timeout: 10000 })
      .then(({ data }) => data.csrfToken)
      .catch((error) => {
        csrfTokenPromise = null;
        throw error;
      });
  }
  return csrfTokenPromise;
}

axiosClient.interceptors.request.use(async (config) => {
  if (SAFE_METHODS.has((config.method || 'get').toLowerCase())) {
    return config;
  }
  const csrfToken = await ensureCsrfToken();
  config.headers.set('X-CSRF-Token', csrfToken);
  return config;
});

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response &&
      error.response.status === 403 &&
      /CSRF/.test(error.response.data?.error || '') &&
      error.config &&
      !error.config._csrfRetry
    ) {
      resetCsrfToken();
      error.config._csrfRetry = true;
      return axiosClient(error.config);
    }
    if (error.response && error.response.status === 401) {
      resetCsrfToken();
      if (window.location.pathname !== '/' && window.location.pathname !== '/login') {
        window.location.assign('/');
      }
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
