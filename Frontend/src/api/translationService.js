const GOOGLE_URL = 'https://translate.googleapis.com/translate_a/single';
const MYMEMORY_URL =
  import.meta.env.VITE_TRANSLATION_API_URL || 'https://api.mymemory.translated.net/get';
const CACHE_STORAGE_KEY = 'mv_translation_cache_v1';
const MAX_CACHE_ENTRIES = 3000;
const MAX_QUERY_LENGTH = 480;

const memoryCache = new Map();
let cacheLoaded = false;
let persistTimer = null;

function cacheKey(text, from, to) {
  return `${from}|${to}|${text}`;
}

function loadCache() {
  if (cacheLoaded) return;
  cacheLoaded = true;
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      Object.entries(parsed).forEach(([key, value]) => {
        if (typeof value === 'string') memoryCache.set(key, value);
      });
    }
  } catch {
    // Si localStorage no está disponible se usa solo la memoria.
  }
}

function persistCache() {
  if (persistTimer) window.clearTimeout(persistTimer);
  persistTimer = window.setTimeout(() => {
    try {
      const entries = Array.from(memoryCache.entries()).slice(-MAX_CACHE_ENTRIES);
      window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch {
      // Ignorar cuotas o almacenamiento no disponible.
    }
  }, 400);
}

function decodeHtmlEntities(value) {
  if (typeof document === 'undefined') return value;
  const textarea = document.createElement('textarea');
  textarea.innerHTML = value;
  return textarea.value;
}

function isUsableTranslation(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  return !/MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID QUERY/i.test(value);
}

export function isTranslatable(text) {
  const value = String(text ?? '').trim();
  if (value.length < 2) return false;
  if (!/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(value)) return false;
  if (/^(https?:\/\/|www\.)/i.test(value)) return false;
  if (/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(value)) return false;
  if (/^[+()\d\s-]+$/.test(value)) return false;
  return true;
}

export function getCachedTranslation(text, from, to) {
  if (from === to) return text;
  loadCache();
  return memoryCache.get(cacheKey(text, from, to));
}

function setCachedTranslation(text, from, to, translated) {
  loadCache();
  memoryCache.set(cacheKey(text, from, to), translated);
  persistCache();
}

async function requestGoogle(query, from, to, signal) {
  const params = new URLSearchParams({ client: 'gtx', sl: from, tl: to, dt: 't', q: query });
  const response = await fetch(`${GOOGLE_URL}?${params.toString()}`, { signal });
  if (!response.ok) throw new Error(`Google HTTP ${response.status}`);
  const data = await response.json();
  const segments = Array.isArray(data?.[0]) ? data[0] : [];
  const translated = segments.map((segment) => (Array.isArray(segment) ? segment[0] : '')).join('');
  if (!isUsableTranslation(translated)) throw new Error('Google devolvió una traducción vacía');
  return decodeHtmlEntities(translated);
}

async function requestMyMemory(query, from, to, signal) {
  const params = new URLSearchParams({ q: query, langpair: `${from}|${to}` });
  const response = await fetch(`${MYMEMORY_URL}?${params.toString()}`, { signal });
  if (!response.ok) throw new Error(`MyMemory HTTP ${response.status}`);
  const data = await response.json();
  const translated = decodeHtmlEntities(String(data?.responseData?.translatedText ?? ''));
  if (!isUsableTranslation(translated)) throw new Error('MyMemory devolvió una traducción no válida');
  return translated;
}

const PROVIDERS = [requestGoogle, requestMyMemory];

export async function translateText(text, from = 'es', to = 'en', { signal } = {}) {
  const raw = String(text ?? '');
  if (!isTranslatable(raw) || from === to) return raw;

  const cached = getCachedTranslation(raw, from, to);
  if (cached != null) return cached;

  const query = raw.trim().slice(0, MAX_QUERY_LENGTH);
  for (const provider of PROVIDERS) {
    try {
      const translated = await provider(query, from, to, signal);
      setCachedTranslation(raw, from, to, translated);
      return translated;
    } catch (error) {
      if (error.name === 'AbortError') return raw;
    }
  }

  console.warn('[traduccion] No se pudo traducir con las APIs externas:', raw);
  return raw;
}

export async function translateMany(texts, from = 'es', to = 'en', { concurrency = 4 } = {}) {
  const unique = Array.from(new Set((texts || []).filter(isTranslatable)));
  const queue = [...unique];
  const results = new Map();

  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (queue.length > 0) {
      const text = queue.shift();
      const translated = await translateText(text, from, to);
      results.set(text, translated);
    }
  });

  await Promise.all(workers);
  return results;
}
