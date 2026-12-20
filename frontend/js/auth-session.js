const TOKEN_KEY = 'techzone-auth-token';
const TOKEN_EXPIRY_KEY = 'techzone-auth-expires-at';
const USER_NAME_KEY = 'techzone-auth-user-name';
const USER_ID_KEY = 'techzone-auth-user-id';
const SESSION_KEY = 'techzone-admin-session';
const GUEST_PREVIEW_KEY = 'techzone-guest-preview';
const DAY_MS = 24 * 60 * 60 * 1000;
const REMEMBERED_SESSION_DAYS = 30;
const API_BASE = '/api';

export function isGuestPreview() {
  if (new URLSearchParams(location.search).get('guestPreview') === '1') {
    sessionStorage.setItem(GUEST_PREVIEW_KEY, '1');
  }
  return sessionStorage.getItem(GUEST_PREVIEW_KEY) === '1';
}

function getTokenStorage() {
  if (isGuestPreview()) return sessionStorage.getItem(TOKEN_KEY) ? sessionStorage : null;
  if (sessionStorage.getItem(TOKEN_KEY)) return sessionStorage;
  if (localStorage.getItem(TOKEN_KEY)) return localStorage;
  return null;
}

export function getAuthToken() {
  const storage = getTokenStorage();
  if (!storage) return '';
  const expiresAt = Number(storage.getItem(TOKEN_EXPIRY_KEY));
  if (expiresAt && expiresAt <= Date.now()) {
    clearAuthToken();
    return '';
  }
  return storage.getItem(TOKEN_KEY) || '';
}

export function getCachedAuthName() {
  const storage = getTokenStorage();
  if (!getAuthToken() || !storage) return '';
  return storage.getItem(USER_NAME_KEY) || '';
}

export function getCachedAuthUserId() {
  const storage = getTokenStorage();
  if (!getAuthToken() || !storage) return '';
  return storage.getItem(USER_ID_KEY) || '';
}

export function isAdminSession() {
  const storage = getTokenStorage();
  return Boolean(getAuthToken() && storage?.getItem(SESSION_KEY) === '1');
}

function emitAuthChange(detail) {
  window.dispatchEvent(new CustomEvent('techzone:auth-change', { detail }));
}

export function storeAuthUser(user) {
  const storage = getTokenStorage();
  if (!storage || !user) return;
  storage.setItem(USER_NAME_KEY, user.name || '');
  storage.setItem(USER_ID_KEY, user.id || '');
  storage.setItem(SESSION_KEY, user.role === 'admin' ? '1' : '0');
}

export async function getCurrentUser() {
  const token = getAuthToken();
  if (!token) return null;

  const response = await fetch(`${API_BASE}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000)
  });
  const result = await response.json();
  if (getAuthToken() !== token) return null;
  if (response.status === 401) {
    clearAuthToken();
    return null;
  }
  if (!response.ok) throw new Error(result.error?.message || 'Không thể xác minh tài khoản.');
  storeAuthUser(result.data);
  return result.data;
}

export function storeAuthToken(token, remember = false, user = null) {
  const previousUserId = clearStoredAuth();
  const canRememberAcrossTabs = remember && !isGuestPreview();
  const storage = canRememberAcrossTabs ? localStorage : sessionStorage;
  const expiresAt = Date.now() + (canRememberAcrossTabs ? REMEMBERED_SESSION_DAYS * DAY_MS : DAY_MS);
  storage.setItem(TOKEN_KEY, token);
  storage.setItem(TOKEN_EXPIRY_KEY, String(expiresAt));
  storeAuthUser(user);
  emitAuthChange({ previousUserId, currentUserId: user?.id || '' });
}

function clearStoredAuth() {
  const storages = isGuestPreview() ? [sessionStorage] : [sessionStorage, localStorage];
  let previousUserId = '';
  for (const storage of storages) {
    previousUserId ||= storage.getItem(USER_ID_KEY) || '';
    storage.removeItem(TOKEN_KEY);
    storage.removeItem(TOKEN_EXPIRY_KEY);
    storage.removeItem(USER_NAME_KEY);
    storage.removeItem(USER_ID_KEY);
    storage.removeItem(SESSION_KEY);
  }
  return previousUserId;
}

export function clearAuthToken() {
  const previousUserId = clearStoredAuth();
  emitAuthChange({ previousUserId });
}
