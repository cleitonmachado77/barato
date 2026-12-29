type Entry<T> = { at: number; ttl: number; size: number; value: T };

const store = new Map<string, Entry<unknown>>();
const TTL = 20 * 60 * 1000;
const MAX_ENTRIES = 1500;
const MAX_SIZE = 64 * 1024 * 1024;
let total = 0;

function sizeOf(value: unknown) {
  if (typeof value === "string") return value.length * 2;
  try {
    return (JSON.stringify(value)?.length || 0) * 2;
  } catch {
    return 1024;
  }
}

function drop(key: string) {
  const entry = store.get(key);
  if (!entry) return;
  total -= entry.size;
  store.delete(key);
}

export function cacheGet<T>(key: string): T | null {
  const hit = store.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > hit.ttl) {
    drop(key);
    return null;
  }
  return hit.value as T;
}

export function cacheSet<T>(key: string, value: T, ttlMs = TTL) {
  drop(key);
  const size = sizeOf(value) + key.length * 2;
  if (size > MAX_SIZE / 4) return;
  const now = Date.now();
  if (store.size >= MAX_ENTRIES || total + size > MAX_SIZE) {
    for (const [id, entry] of store) if (now - entry.at > entry.ttl) drop(id);
    for (const id of store.keys()) {
      if (store.size < MAX_ENTRIES && total + size <= MAX_SIZE) break;
      drop(id);
    }
  }
  store.set(key, { at: now, ttl: ttlMs, size, value });
  total += size;
}
