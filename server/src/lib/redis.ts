import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { env } from '../config/env.js';

const hasUpstashEnv = Boolean(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN);

/**
 * Upstash REST Redis client (per `upstash-redis-js` skill).
 * Uses `Redis.fromEnv()` when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set.
 */
export const upstashRedis: Redis | null = hasUpstashEnv
  ? new Redis({
      url: env.UPSTASH_REDIS_REST_URL,
      token: env.UPSTASH_REDIS_REST_TOKEN,
      enableAutoPipelining: true,
      retry: { retries: 3 },
    })
  : null;

const ephemeralCache = new Map();

export function createUpstashLimiter(
  prefix: string,
  requests: number,
  window: Parameters<typeof Ratelimit.slidingWindow>[1]
): Ratelimit | null {
  if (!upstashRedis) return null;
  return new Ratelimit({
    redis: upstashRedis,
    limiter: Ratelimit.slidingWindow(requests, window),
    prefix: `skilltwin:rl:${prefix}`,
    ephemeralCache,
    analytics: true,
  });
}
