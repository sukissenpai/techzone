const TOKEN_KEY = 'techzone-auth-token';
const API_BASE = 'http://127.0.0.1:3000/api';

export function getAuthToken() {
  return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || '';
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
  return result.data;
}

export function storeAuthToken(token, remember = false) {
  clearAuthToken();
  (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
}

export function clearAuthToken() {
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem('techzone-admin-session');
}
