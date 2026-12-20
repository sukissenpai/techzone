const TOKEN_KEY = 'techzone-auth-token';
const TOKEN_EXPIRY_KEY = 'techzone-auth-expires-at';
const USER_NAME_KEY = 'techzone-auth-user-name';
const SESSION_KEY = 'techzone-admin-session';
const DAY_MS = 24 * 60 * 60 * 1000;
const REMEMBERED_SESSION_DAYS = 30;
const API_BASE = '/api';

function getTokenStorage() {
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

function emitAuthChange() {
  window.dispatchEvent(new Event('techzone:auth-change'));
}

export function storeAuthUser(user) {
  const storage = getTokenStorage();
  if (!storage || !user) return;
  storage.setItem(USER_NAME_KEY, user.name || '');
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
  if (response.status === 401) {
    clearAuthToken();
    return null;
  }
  if (!response.ok) throw new Error(result.error?.message || 'Không thể xác minh tài khoản.');
  storeAuthUser(result.data);
  return result.data;
}

export function storeAuthToken(token, remember = false, user = null) {
  clearStoredAuth();
  const storage = remember ? localStorage : sessionStorage;
  const expiresAt = Date.now() + (remember ? REMEMBERED_SESSION_DAYS * DAY_MS : DAY_MS);
  storage.setItem(TOKEN_KEY, token);
  storage.setItem(TOKEN_EXPIRY_KEY, String(expiresAt));
  storeAuthUser(user);
  emitAuthChange();
}

function clearStoredAuth() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_EXPIRY_KEY);
  sessionStorage.removeItem(USER_NAME_KEY);
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_EXPIRY_KEY);
  localStorage.removeItem(USER_NAME_KEY);
  localStorage.removeItem(SESSION_KEY);
}

export function clearAuthToken() {
  clearStoredAuth();
  emitAuthChange();
}
