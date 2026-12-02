import { LRUCache } from "lru-cache";

export const CACHE_MAX_ENTRIES = 500;
export const CACHE_TTL = 10 * 60 * 1000;

export const cache = new LRUCache<string, object>({
  max: CACHE_MAX_ENTRIES,
  ttl: CACHE_TTL,
});

// Récupère une valeur du cache
export function getCachedValue<T extends object>(key: string) {
  return cache.get(key) as T | undefined;
}

// Enregistre une valeur dans le cache
export function setCachedValue<T extends object>(key: string, value: T) {
  cache.set(key, value);
}
