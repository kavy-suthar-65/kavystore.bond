// ─── API Client for Express Backend ─────────────────────────────
const DEFAULT_PROD_API_URL = 'https://kavystorebackend.vercel.app';
const RAW_API_BASE = import.meta.env.VITE_API_URL !== undefined
  ? import.meta.env.VITE_API_URL.replace(/\/+$/, '')
  : (import.meta.env.PROD ? DEFAULT_PROD_API_URL : '');
const API_BASE = `${RAW_API_BASE}/api`;
export const ASSET_SERVER_URL = RAW_API_BASE;

export function getImageUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) return path;
  return `${RAW_API_BASE}${path.startsWith('/') ? path : '/' + path}`;
}

const GET_CACHE = new Map();
const IN_FLIGHT = new Map();
const CLIENT_CACHE_TTL = 45 * 1000;

function isCacheableGet(endpoint, options) {
  if (options.noCache) return false;
  if (options.method && options.method !== 'GET') return false;
  return !endpoint.startsWith('/admin') && !endpoint.startsWith('/auth') && !endpoint.startsWith('/orders') && !endpoint.startsWith('/payments');
}

export function clearApiCache(prefix = '') {
  if (!prefix) {
    GET_CACHE.clear();
    return;
  }
  for (const key of GET_CACHE.keys()) {
    if (key.startsWith(prefix)) GET_CACHE.delete(key);
  }
}

async function request(endpoint, options = {}) {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = cleanEndpoint.startsWith('/api') ? `${RAW_API_BASE}${cleanEndpoint}` : `${API_BASE}${cleanEndpoint}`;
  const method = (options.method || 'GET').toUpperCase();

  if (method === 'GET' && isCacheableGet(cleanEndpoint, options)) {
    const cached = GET_CACHE.get(url);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data;
    }
    if (IN_FLIGHT.has(url)) {
      return IN_FLIGHT.get(url);
    }
  }

  const execFetch = async () => {
    const headers = { ...options.headers };
    const token = localStorage.getItem('kavy_token');
    if (token && !headers['Authorization']) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    // Only set application/json if body is not FormData
    let body = options.body;
    if (body && !(body instanceof FormData) && typeof body === 'object') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }

    const controller = !options.signal ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), options.timeoutMs || 25000) : null;

    let response;
    try {
      response = await fetch(url, {
        ...options,
        headers,
        body,
        credentials: 'include',
        signal: options.signal || controller?.signal,
      });
    } catch (netErr) {
      if (netErr?.name === 'AbortError') {
        throw new Error('Server took too long to respond. Please try again in a moment.');
      }
      console.error('[API Network Error]', netErr);
      throw new Error('Server connection error. Please make sure backend is running.');
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }

    const contentType = response.headers.get('content-type') || '';
    let data;
    try {
      if (contentType.includes('application/json')) {
        data = await response.json();
      } else {
        data = await response.text();
      }
    } catch {
      data = null;
    }

    if (!response.ok) {
      const errorMsg =
        (typeof data === 'object' && (data?.error || data?.message)) ||
        (typeof data === 'string' && data.length < 200 ? data : '') ||
        response.statusText ||
        'Request failed';
      const err = new Error(errorMsg);
      err.status = response.status;
      err.data = data;
      throw err;
    }

    if (method === 'GET' && isCacheableGet(cleanEndpoint, options)) {
      GET_CACHE.set(url, { data, expiresAt: Date.now() + CLIENT_CACHE_TTL });
    } else if (method !== 'GET') {
      clearApiCache();
    }

    return data;
  };

  if (method === 'GET' && isCacheableGet(cleanEndpoint, options)) {
    const p = execFetch().finally(() => IN_FLIGHT.delete(url));
    IN_FLIGHT.set(url, p);
    return p;
  }

  return execFetch();
}

export const api = {
  get: (endpoint, options = {}) => request(endpoint, { ...options, method: 'GET' }),
  post: (endpoint, body) => request(endpoint, { method: 'POST', body }),
  put: (endpoint, body) => request(endpoint, { method: 'PUT', body }),
  delete: (endpoint) => request(endpoint, { method: 'DELETE' }),
  upload: (endpoint, formData) => request(endpoint, { method: 'POST', body: formData }),
};

// ─── Formatting Helpers ──────────────────────────────────────
export function formatPrice(price) {
  return `₹${Number(price || 0).toLocaleString('en-IN')}`;
}

export function formatDate(dateString) {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function calcDiscount(price, compareAtPrice) {
  if (!compareAtPrice || compareAtPrice <= price) return 0;
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}

export function slugify(text) {
  if (!text) return '';
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-');
}
