const BASE = import.meta.env.VITE_API_URL || '';

export function getToken() {
  return localStorage.getItem('rc_token') || '';
}
export function setToken(t) {
  if (t) localStorage.setItem('rc_token', t);
  else localStorage.removeItem('rc_token');
}
export function getUser() {
  try { return JSON.parse(localStorage.getItem('rc_user') || 'null'); } catch { return null; }
}
export function setUser(u) {
  if (u) localStorage.setItem('rc_user', JSON.stringify(u));
  else localStorage.removeItem('rc_user');
}

export async function api(path, { method = 'GET', body, token } = {}) {
  const t = token ?? getToken();
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(t ? { Authorization: `Bearer ${t}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!res.ok) {
    const msg = data?.error?.message || data?.message || `HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}
