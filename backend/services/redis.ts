import { Redis } from '@upstash/redis';
import { serverEnv } from '../config/env';

interface MemoryCacheEntry {
  value: string;
  expiresAt: number;
}

interface MemoryRateEntry {
  count: number;
  resetAt: number;
}

const memoryCache = new Map<string, MemoryCacheEntry>();
const memoryRate = new Map<string, MemoryRateEntry>();

let redisClient: Redis | null = null;

function getUpstashClient(): Redis | null {
  if (!serverEnv.hasUpstashRedis) return null;
  if (!redisClient) {
    redisClient = new Redis({
      url: serverEnv.UPSTASH_REDIS_REST_URL,
      token: serverEnv.UPSTASH_REDIS_REST_TOKEN,
    });
  }
  return redisClient;
}

function cleanupExpiredMemory(): void {
  const now = Date.now();
  if (memoryCache.size > 400) {
    for (const [k, v] of memoryCache.entries()) {
      if (v.expiresAt <= now) memoryCache.delete(k);
    }
  }
  if (memoryRate.size > 1000) {
    for (const [k, v] of memoryRate.entries()) {
      if (v.resetAt <= now) memoryRate.delete(k);
    }
  }
}

export const redisService = {
  isConfigured(): boolean {
    return serverEnv.hasUpstashRedis;
  },

  async getJson<T>(key: string): Promise<T | null> {
    const client = getUpstashClient();
    if (client) {
      try {
        const val = await client.get<T>(key);
        return val ?? null;
      } catch {
        // Fallback to memory cache if Upstash unreachable momentarily
      }
    }

    const entry = memoryCache.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      memoryCache.delete(key);
      return null;
    }
    try {
      return JSON.parse(entry.value) as T;
    } catch {
      return null;
    }
  },

  async setJson(key: string, value: unknown, ttlSeconds = 60): Promise<void> {
    const client = getUpstashClient();
    if (client) {
      try {
        await client.set(key, value, { ex: ttlSeconds });
        return;
      } catch {
        // Fallback to memory cache
      }
    }

    cleanupExpiredMemory();
    memoryCache.set(key, {
      value: JSON.stringify(value),
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  },

  async del(key: string): Promise<void> {
    const client = getUpstashClient();
    if (client) {
      try {
        await client.del(key);
      } catch {
        // Ignore transient Redis error
      }
    }
    memoryCache.delete(key);
  },

  async checkRateLimit(params: {
    identifier: string;
    maxRequests: number;
    windowSeconds: number;
  }): Promise<{ allowed: boolean; remaining: number; resetInSeconds: number }> {
    const key = `ratelimit:${params.identifier}`;
    const client = getUpstashClient();

    if (client) {
      try {
        const count = await client.incr(key);
        if (count === 1) {
          await client.expire(key, params.windowSeconds);
        }
        const remaining = Math.max(0, params.maxRequests - count);
        return {
          allowed: count <= params.maxRequests,
          remaining,
          resetInSeconds: params.windowSeconds,
        };
      } catch {
        // Fall through to memory limiter
      }
    }

    cleanupExpiredMemory();
    const now = Date.now();
    const existing = memoryRate.get(key);
    if (!existing || existing.resetAt <= now) {
      memoryRate.set(key, {
        count: 1,
        resetAt: now + params.windowSeconds * 1000,
      });
      return {
        allowed: true,
        remaining: Math.max(0, params.maxRequests - 1),
        resetInSeconds: params.windowSeconds,
      };
    }

    existing.count += 1;
    const resetInSeconds = Math.max(
      1,
      Math.ceil((existing.resetAt - now) / 1000),
    );
    return {
      allowed: existing.count <= params.maxRequests,
      remaining: Math.max(0, params.maxRequests - existing.count),
      resetInSeconds,
    };
  },

  async acquireIdempotencyLock(
    key: string,
    ttlSeconds = 300,
  ): Promise<boolean> {
    const fullKey = `idempotency:${key}`;
    const client = getUpstashClient();

    if (client) {
      try {
        const res = await client.set(fullKey, '1', {
          nx: true,
          ex: ttlSeconds,
        });
        return res === 'OK';
      } catch {
        // Fall through to memory lock
      }
    }

    cleanupExpiredMemory();
    const now = Date.now();
    const existing = memoryCache.get(fullKey);
    if (existing && existing.expiresAt > now) {
      return false;
    }
    memoryCache.set(fullKey, {
      value: '1',
      expiresAt: now + ttlSeconds * 1000,
    });
    return true;
  },

  async getLoginLockRemainingSeconds(emailKey: string): Promise<number> {
    const lockKey = `auth:lock:${emailKey.toLowerCase()}`;
    const entry = await this.getJson<{ until: number }>(lockKey);
    if (!entry) return 0;
    const remaining = Math.ceil((entry.until - Date.now()) / 1000);
    return remaining > 0 ? remaining : 0;
  },

  async recordLoginFailure(
    emailKey: string,
    computeLockSec: (count: number) => number,
  ): Promise<{ failureCount: number; lockSeconds: number }> {
    const clean = emailKey.toLowerCase();
    const failKey = `auth:fail:${clean}`;
    const existing = await this.getJson<{ count: number }>(failKey);
    const failureCount = (existing?.count ?? 0) + 1;
    await this.setJson(failKey, { count: failureCount }, 3600);
    const lockSeconds = computeLockSec(failureCount);
    if (lockSeconds > 0) {
      await this.setJson(
        `auth:lock:${clean}`,
        { until: Date.now() + lockSeconds * 1000 },
        lockSeconds,
      );
    }
    return { failureCount, lockSeconds };
  },

  async clearLoginFailures(emailKey: string): Promise<void> {
    const clean = emailKey.toLowerCase();
    await Promise.all([
      this.del(`auth:fail:${clean}`),
      this.del(`auth:lock:${clean}`),
    ]);
  },

  async revokeTokenJti(jti: string, ttlSeconds = 1209600): Promise<void> {
    if (!jti) return;
    await this.setJson(`auth:revoked:${jti}`, { revokedAt: Date.now() }, ttlSeconds);
  },

  async isTokenRevoked(jti: string): Promise<boolean> {
    if (!jti) return false;
    const entry = await this.getJson<{ revokedAt: number }>(`auth:revoked:${jti}`);
    return Boolean(entry);
  },

  async registerUserSessionJti(params: {
    uid: string;
    jti: string;
    maxConcurrent?: number;
    ttlSeconds?: number;
  }): Promise<{ revokedOldCount: number }> {
    const maxConcurrent = params.maxConcurrent ?? 2;
    const ttlSeconds = params.ttlSeconds ?? 1209600;
    const sessionsKey = `auth:sessions:${params.uid}`;
    const existing = (await this.getJson<string[]>(sessionsKey)) ?? [];
    const nextList = [...existing.filter((x) => x !== params.jti), params.jti];
    let revokedOldCount = 0;
    while (nextList.length > maxConcurrent) {
      const oldest = nextList.shift();
      if (oldest) {
        await this.revokeTokenJti(oldest, ttlSeconds);
        revokedOldCount += 1;
      }
    }
    await this.setJson(sessionsKey, nextList, ttlSeconds);
    return { revokedOldCount };
  },
};

