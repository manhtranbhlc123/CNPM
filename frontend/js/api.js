// API Utility Functions
(function () {
  if (typeof window === 'undefined') return;
  if (window.__globalLoaderInitialized) return;
  window.__globalLoaderInitialized = true;

  let pendingCount = 0;
  let hideTimer = null;

  function ensureLoader() {
    const existing = document.getElementById('global-page-loader');
    if (existing) return existing;

    const styleId = 'global-page-loader-style';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `
 #global-page-loader{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.85);z-index:99999;opacity:1;transition:opacity .2s ease}
 #global-page-loader.hidden{opacity:0}
 #global-page-loader .spinner{width:42px;height:42px;border:4px solid rgba(0,0,0,.15);border-top-color:rgba(0,0,0,.55);border-radius:50%;animation:globalPageSpin .8s linear infinite}
 @keyframes globalPageSpin{to{transform:rotate(360deg)}}
      `.trim();
      document.head.appendChild(style);
    }

    const loader = document.createElement('div');
    loader.id = 'global-page-loader';
    loader.setAttribute('aria-hidden', 'true');
    loader.innerHTML = '<div class="spinner"></div>';
    document.body.appendChild(loader);
    return loader;
  }

  function showLoader() {
    if (hideTimer) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
    const loader = ensureLoader();
    loader.style.display = 'flex';
    loader.classList.remove('hidden');
  }

  function hideLoaderSoon() {
    const loader = document.getElementById('global-page-loader');
    if (!loader) return;
    loader.classList.add('hidden');
    hideTimer = window.setTimeout(() => {
      const el = document.getElementById('global-page-loader');
      if (el) el.style.display = 'none';
      hideTimer = null;
    }, 220);
  }

  window.__beginGlobalLoading = function () {
    pendingCount += 1;
    showLoader();
  };

  window.__endGlobalLoading = function () {
    pendingCount = Math.max(0, pendingCount - 1);
    if (pendingCount === 0) {
      hideLoaderSoon();
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', showLoader);
  } else {
    showLoader();
  }

  window.addEventListener('load', () => {
    if (pendingCount === 0) hideLoaderSoon();
  });
})();

const API_BASE = (() => {
  if (typeof window === 'undefined') return 'http://localhost:5000';
  const host = window.location && window.location.hostname;
  if (host === '127.0.0.1') return 'http://127.0.0.1:5000';
  return 'http://localhost:5000';
})();

/**
 * Get authentication token from localStorage
 */
function getAuthToken() {
  const token = sessionStorage.getItem('authToken');
  if (token) return token;

  // Fallback: keep navigation stable even if sessionStorage is lost
  return localStorage.getItem('authToken');
}

/**
 * Check if user is authenticated
 */
function isAuthenticated() {
  return !!getAuthToken();
}

async function refreshAccessToken() {
  const response = await fetch(`${API_BASE}/api/auth/refresh-token`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
  });

  let data;
  try {
    data = await response.clone().json();
  } catch (_) {
    data = null;
  }

  if (!response.ok || !data || !data.success) {
    return { ok: false };
  }

  const token = (data.data && (data.data.accessToken || data.data.token)) || null;
  if (!token) return { ok: false };

  sessionStorage.setItem('authToken', token);
  localStorage.setItem('authToken', token);
  return { ok: true, token };
}

/**
 * Make authenticated API request
 */
async function apiRequest(endpoint, options = {}) {
  const token = getAuthToken();
  const { timeoutMs, ...fetchOptions } = options;

  const isFormDataBody = typeof FormData !== 'undefined' && fetchOptions && fetchOptions.body instanceof FormData;

  const defaultHeaders = {};

  if (!isFormDataBody) {
    defaultHeaders['Content-Type'] = 'application/json';
  }

  if (token) {
    defaultHeaders['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    cache: 'no-store',
    credentials: 'include',
    ...fetchOptions,
    headers: {
      ...defaultHeaders,
      ...(fetchOptions.headers || {}),
    },
  };

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const resolvedTimeoutMs = Number.isFinite(timeoutMs) ? timeoutMs : 30000;
  const timeoutId = controller ? window.setTimeout(() => controller.abort(), resolvedTimeoutMs) : null;

  if (typeof window !== 'undefined' && typeof window.__beginGlobalLoading === 'function') {
    window.__beginGlobalLoading();
  }

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...config,
      signal: controller ? controller.signal : undefined,
    });

    let data;
    try {
      const cloned = response.clone();
      data = await cloned.json();
    } catch (_) {
      try {
        const text = await response.text();
        data = text ? { success: false, message: text } : null;
      } catch (__) {
        data = null;
      }
    }

    // If unauthorized, try refresh token once, then retry once
    if (response.status === 401) {
      const isLoginEndpoint = endpoint === '/api/auth/login';
      const isRefreshEndpoint = endpoint === '/api/auth/refresh-token';
      const alreadyRetried = fetchOptions && fetchOptions.__retriedAfterRefresh === true;

      if (!isLoginEndpoint && !isRefreshEndpoint && !alreadyRetried) {
        const refreshed = await refreshAccessToken();
        if (refreshed && refreshed.ok) {
          const retryOptions = { ...options, __retriedAfterRefresh: true };
          return apiRequest(endpoint, retryOptions);
        }
      }

      // Refresh failed or cannot refresh -> clear token and redirect to login
      sessionStorage.removeItem('authToken');
      sessionStorage.removeItem('userEmail');
      sessionStorage.removeItem('userRole');
      localStorage.removeItem('authToken');
      localStorage.removeItem('userEmail');
      localStorage.removeItem('userRole');

      const path = (window.location && window.location.pathname) || '';
      const onIndex = /(^|\/)(index\.html)$/i.test(path) || path.endsWith('/');
      const alreadyRedirecting = sessionStorage.getItem('__redirectingToLogin') === '1';

      if (!isLoginEndpoint && !onIndex && !alreadyRedirecting) {
        sessionStorage.setItem('__redirectingToLogin', '1');
        window.location.href = 'index.html';
      }
    }

    return { response, data };
  } catch (error) {
    console.error('API request error:', error);
    throw error;
  } finally {
    if (timeoutId) window.clearTimeout(timeoutId);

    if (typeof window !== 'undefined' && typeof window.__endGlobalLoading === 'function') {
      window.__endGlobalLoading();
    }
  }
}

/**
 * Authentication API calls
 */
const authAPI = {
  async login(email, password) {
    const { response, data } = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    return { response, data };
  },

  async logout() {
    const { response, data } = await apiRequest('/api/auth/logout', {
      method: 'POST',
    });
    return { response, data };
  },

  async getProfile() {
    const { response, data } = await apiRequest('/api/auth/me', {
      method: 'GET',
    });
    return { response, data };
  },

  async forgotPassword(email) {
    const { response, data } = await apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return { response, data };
  },

  async resetPassword(email, otpCode, newPassword) {
    const { response, data } = await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, otpCode, newPassword }),
    });
    return { response, data };
  },

  async updateProfile(profileData) {
    const { response, data } = await apiRequest('/api/auth/me', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });
    return { response, data };
  },
};

/**
 * Check authentication and redirect if not logged in
 */
function requireAuth() {
  if (!isAuthenticated()) {
    window.location.href = 'index.html';
    return false;
  }
  return true;
}

function __ensureUiShell() {
  if (typeof document === 'undefined') return;

  if (!document.getElementById('__global_loader')) {
    const loader = document.createElement('div');
    loader.id = '__global_loader';
    loader.setAttribute('aria-hidden', 'true');
    loader.innerHTML = '<div class="__spinner" aria-hidden="true"></div>';
    document.body.appendChild(loader);
  }

  if (!document.getElementById('__toast_container')) {
    const c = document.createElement('div');
    c.id = '__toast_container';
    c.setAttribute('aria-live', 'polite');
    c.setAttribute('aria-atomic', 'true');
    document.body.appendChild(c);
  }
}

function __notify(type, message, opts = {}) {
  if (typeof document === 'undefined') return;
  __ensureUiShell();

  const container = document.getElementById('__toast_container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `__toast __toast-${type || 'info'}`;

  const msg = message == null ? '' : String(message);
  toast.textContent = msg;
  container.appendChild(toast);

  const durationMs = Number.isFinite(opts.durationMs) ? opts.durationMs : 2800;
  window.setTimeout(() => {
    toast.classList.add('__toast-hide');
    window.setTimeout(() => {
      if (toast && toast.parentNode) toast.parentNode.removeChild(toast);
    }, 250);
  }, Math.max(500, durationMs));
}

function __flashNotify(type, message) {
  try {
    sessionStorage.setItem('__flash_toast_type', String(type || 'info'));
    sessionStorage.setItem('__flash_toast_message', String(message || ''));
  } catch (_) {
    // ignore
  }
}

function __consumeFlashNotify() {
  try {
    const type = sessionStorage.getItem('__flash_toast_type');
    const msg = sessionStorage.getItem('__flash_toast_message');
    if (type && msg) {
      sessionStorage.removeItem('__flash_toast_type');
      sessionStorage.removeItem('__flash_toast_message');
      __notify(type, msg);
    }
  } catch (_) {
    // ignore
  }
}

(function initGlobalUiHelpers() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  let pending = 0;
  let hideTimer = null;

  function show() {
    __ensureUiShell();
    const el = document.getElementById('__global_loader');
    if (!el) return;
    if (hideTimer) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
    el.classList.add('__show');
  }

  function hide() {
    const el = document.getElementById('__global_loader');
    if (!el) return;
    hideTimer = window.setTimeout(() => {
      el.classList.remove('__show');
      hideTimer = null;
    }, 150);
  }

  window.__beginGlobalLoading = function () {
    pending += 1;
    show();
  };

  window.__endGlobalLoading = function () {
    pending = Math.max(0, pending - 1);
    if (pending === 0) hide();
  };

  window.notifySuccess = function (message, opts) {
    __notify('success', message, opts);
  };
  window.notifyError = function (message, opts) {
    __notify('error', message, opts);
  };
  window.notifyInfo = function (message, opts) {
    __notify('info', message, opts);
  };
  window.flashNotifySuccess = function (message) {
    __flashNotify('success', message);
  };
  window.flashNotifyError = function (message) {
    __flashNotify('error', message);
  };

  document.addEventListener('DOMContentLoaded', () => {
    __ensureUiShell();
    __consumeFlashNotify();

    document.addEventListener('click', (e) => {
      const a = e.target && e.target.closest ? e.target.closest('a') : null;
      if (!a) return;
      const href = a.getAttribute('href');
      if (!href) return;
      // Ignore file downloads (export excel uses a blob: URL and download attribute)
      // If we show the global loader for these, it may never hide because there is no navigation.
      if (a.hasAttribute('download')) return;
      if (href.startsWith('blob:')) return;
      if (href.startsWith('#') || href.startsWith('javascript:')) return;
      if (a.getAttribute('target') === '_blank') return;
      show();
    });

    window.addEventListener('beforeunload', () => {
      show();
    });
  });
})();

