// Оддий хотирадаги чеклов (битта сервер нусхаси учун етарли; сервер қайта ишга тушса ноль бўлади).

export interface Limiter {
  blocked(key: string, now?: number): boolean;
  fail(key: string, now?: number): void;
  reset(key: string): void;
}

/** windowMs ичида maxFails та хатодан кейин key'ни blockMs га блоклайди. */
export function createLimiter(maxFails: number, windowMs: number, blockMs: number): Limiter {
  const buckets = new Map<string, { fails: number; firstAt: number; blockedUntil: number }>();
  return {
    blocked(key, now = Date.now()) {
      const b = buckets.get(key);
      if (!b) return false;
      if (b.blockedUntil > now) return true;
      if (b.blockedUntil && b.blockedUntil <= now) buckets.delete(key);
      return false;
    },
    fail(key, now = Date.now()) {
      let b = buckets.get(key);
      if (!b || now - b.firstAt > windowMs) b = { fails: 0, firstAt: now, blockedUntil: 0 };
      b.fails += 1;
      if (b.fails >= maxFails) b.blockedUntil = now + blockMs;
      buckets.set(key, b);
      if (buckets.size > 10_000) {
        // хотира ўсиб кетмасин
        for (const [k, v] of buckets) if (v.blockedUntil < now && now - v.firstAt > windowMs) buckets.delete(k);
      }
    },
    reset(key) {
      buckets.delete(key);
    },
  };
}

const MIN = 60_000;
/** Битта рақамга: 15 дақиқада 5 нотўғри парол → 15 дақиқа блок. */
export const loginByPhone = createLimiter(5, 15 * MIN, 15 * MIN);
/** Битта IP'дан: 15 дақиқада 30 нотўғри парол → 15 дақиқа блок. */
export const loginByIp = createLimiter(30, 15 * MIN, 15 * MIN);
