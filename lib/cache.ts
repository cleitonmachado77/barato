type Entry<T> = { at: number; value: T };

const store = new Map<string, Entry<unknown>>();
const TTL = 20 * 60 * 1000;

export function cacheGet<T>(key: string): T | null {
  const hit = store.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > TTL) {
    store.delete(key);
    return null;
  }
  return hit.value as T;
}

export function cacheSet<T>(key: string, value: T) {
  store.set(key, { at: Date.now(), value });
}
