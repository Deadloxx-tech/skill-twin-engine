import { Redis } from 'ioredis';
import { upstashRedis } from '../lib/redis.js';
import { env } from './env.js';

interface CacheEntry {
  value: string;
  expiresAt: number | null;
}

class LocalMemoryStore {
  private store = new Map<string, CacheEntry>();
  private zsets = new Map<string, Map<string, number>>();

  async get(key: string): Promise<string | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
    this.store.set(key, { value, expiresAt });
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }

  async zincrby(key: string, increment: number, member: string): Promise<void> {
    let set = this.zsets.get(key);
    if (!set) {
      set = new Map<string, number>();
      this.zsets.set(key, set);
    }
    set.set(member, (set.get(member) ?? 0) + increment);
  }

  async zrevrangeWithScores(key: string, start: number, stop: number): Promise<Array<{ member: string; score: number }>> {
    const set = this.zsets.get(key);
    if (!set) return [];
    return [...set.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(start, stop + 1)
      .map(([member, score]) => ({ member, score }));
  }
}

export const memoryStore = new LocalMemoryStore();

let redisClient: Redis | null = null;
let redisPubClient: Redis | null = null;
let redisSubClient: Redis | null = null;
let redisAvailable = false;

export async function initRedis(): Promise<boolean> {
  if (upstashRedis) {
    try {
      await upstashRedis.ping();
      console.log('✅ Upstash REST Redis connected (cache + @upstash/ratelimit active)');
    } catch (err) {
      console.warn('⚠️  Upstash REST ping failed:', (err as Error).message);
    }
  }

  if (!env.REDIS_URL) {
    if (!upstashRedis) {
      console.log('ℹ️  REDIS_URL not set — using local in-memory cache & Socket.IO adapter fallback.');
    }
    return Boolean(upstashRedis);
  }

  try {
    const tlsOptions = env.REDIS_URL.startsWith('rediss://') ? { tls: {} } : {};
    redisClient = new Redis(env.REDIS_URL, {
      ...tlsOptions,
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      lazyConnect: true,
    });
    await redisClient.connect();
    redisPubClient = redisClient.duplicate();
    redisSubClient = redisClient.duplicate();
    await Promise.all([redisPubClient.connect(), redisSubClient.connect()]);
    redisAvailable = true;
    console.log('✅ Redis TCP connected (Socket.IO Pub/Sub adapter ready)');
    return true;
  } catch (err) {
    console.warn('⚠️  Redis TCP connection failed, falling back for Pub/Sub:', (err as Error).message);
    redisClient = null;
    redisPubClient = null;
    redisSubClient = null;
    redisAvailable = false;
    return Boolean(upstashRedis);
  }
}

export function isRedisAvailable(): boolean {
  return Boolean(upstashRedis) || (redisAvailable && redisClient !== null);
}

export function getRedisClient(): Redis | null {
  return redisAvailable ? redisClient : null;
}

export function getRedisPubSub(): { pub: Redis; sub: Redis } | null {
  if (!redisAvailable || !redisPubClient || !redisSubClient) return null;
  return { pub: redisPubClient, sub: redisSubClient };
}

export async function cacheGet(key: string): Promise<string | null> {
  if (upstashRedis) {
    const val = await upstashRedis.get<string>(key);
    if (val === null || val === undefined) return null;
    return typeof val === 'string' ? val : JSON.stringify(val);
  }
  if (redisAvailable && redisClient) {
    return redisClient.get(key);
  }
  return memoryStore.get(key);
}

export async function cacheSet(key: string, value: string, ttlSeconds?: number): Promise<void> {
  if (upstashRedis) {
    if (ttlSeconds) {
      await upstashRedis.set(key, value, { ex: ttlSeconds });
    } else {
      await upstashRedis.set(key, value);
    }
    return;
  }
  if (redisAvailable && redisClient) {
    if (ttlSeconds) {
      await redisClient.set(key, value, 'EX', ttlSeconds);
    } else {
      await redisClient.set(key, value);
    }
    return;
  }
  await memoryStore.set(key, value, ttlSeconds);
}

export async function cacheDel(key: string): Promise<void> {
  if (upstashRedis) {
    await upstashRedis.del(key);
    return;
  }
  if (redisAvailable && redisClient) {
    await redisClient.del(key);
    return;
  }
  await memoryStore.del(key);
}

export async function incrementSkillDemand(skill: string, amount = 1): Promise<void> {
  const key = 'market:trending_skills';
  if (upstashRedis) {
    await upstashRedis.zincrby(key, amount, skill);
    return;
  }
  if (redisAvailable && redisClient) {
    await redisClient.zincrby(key, amount, skill);
    return;
  }
  await memoryStore.zincrby(key, amount, skill);
}

export async function getTopDemandSkills(limit = 15): Promise<Array<{ skill: string; count: number }>> {
  const key = 'market:trending_skills';
  if (upstashRedis) {
    const raw = await upstashRedis.zrange<(string | number)[]>(key, 0, limit - 1, {
      rev: true,
      withScores: true,
    });
    const results: Array<{ skill: string; count: number }> = [];
    for (let i = 0; i < raw.length; i += 2) {
      results.push({ skill: String(raw[i]), count: Number(raw[i + 1]) });
    }
    return results;
  }
  if (redisAvailable && redisClient) {
    const raw = await redisClient.zrevrange(key, 0, limit - 1, 'WITHSCORES');
    const results: Array<{ skill: string; count: number }> = [];
    for (let i = 0; i < raw.length; i += 2) {
      results.push({ skill: raw[i], count: Number(raw[i + 1]) });
    }
    return results;
  }
  const items = await memoryStore.zrevrangeWithScores(key, 0, limit - 1);
  return items.map((i) => ({ skill: i.member, count: i.score }));
}

export async function closeRedis(): Promise<void> {
  await Promise.all([
    redisClient?.quit().catch(() => undefined),
    redisPubClient?.quit().catch(() => undefined),
    redisSubClient?.quit().catch(() => undefined),
  ]);
}
