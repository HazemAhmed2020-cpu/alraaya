const mem = new Map<string, string>();

async function getItem(key: string): Promise<string | null> {
  try {
    if (typeof localStorage !== 'undefined') return localStorage.getItem(key);
  } catch {}
  return mem.get(key) ?? null;
}

async function setItem(key: string, value: string): Promise<void> {
  try {
    if (typeof localStorage !== 'undefined') { localStorage.setItem(key, value); return; }
  } catch {}
  mem.set(key, value);
}

async function removeItem(key: string): Promise<void> {
  try {
    if (typeof localStorage !== 'undefined') { localStorage.removeItem(key); return; }
  } catch {}
  mem.delete(key);
}

export const storage = { getItem, setItem, removeItem };
