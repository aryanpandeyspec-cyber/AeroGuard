interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const cacheStore = new Map<string, CacheEntry<unknown>>();

export function getCached<T>(key: string): T | null {
  const entry = cacheStore.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    return null;
  }
  return entry.value as T;
}

/**
 * Retrieve stale cached entry (used as honest last-valid fallback if upstream API fails).
 */
export function getStaleCached<T>(key: string): T | null {
  const entry = cacheStore.get(key);
  return entry ? (entry.value as T) : null;
}

export function setCached<T>(key: string, value: T, ttlMs: number): void {
  cacheStore.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

// Simple server-side token bucket per IP/key to protect upstream quotas
const rateWindow = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(bucket: string, maxRequests = 40, windowMs = 60_000): boolean {
  const now = Date.now();
  const current = rateWindow.get(bucket);
  if (!current || now > current.resetAt) {
    rateWindow.set(bucket, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= maxRequests) {
    return false;
  }
  current.count += 1;
  return true;
}
