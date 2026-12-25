import { getPrismaClient } from "@/lib/prisma";

interface MemoryCacheEntry {
  payload: unknown;
  expiresAt: number;
}

const MAX_MEM_CACHE_ENTRIES = 500;

const globalCache = globalThis as unknown as {
  __cpsAiCache?: Map<string, MemoryCacheEntry>;
};

function getMemCache(): Map<string, MemoryCacheEntry> {
  if (!globalCache.__cpsAiCache) {
    globalCache.__cpsAiCache = new Map();
  }
  return globalCache.__cpsAiCache;
}

function pruneMemCache(map: Map<string, MemoryCacheEntry>, now: number) {
  for (const [k, v] of map.entries()) {
    if (v.expiresAt <= now) {
      map.delete(k);
    }
  }
  while (map.size > MAX_MEM_CACHE_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (!oldestKey) break;
    map.delete(oldestKey);
  }
}

export async function getAiCache<T>(cacheKey: string): Promise<T | null> {
  const now = Date.now();
  const map = getMemCache();
  const mem = map.get(cacheKey);
  if (mem) {
    if (mem.expiresAt > now) {
      return mem.payload as T;
    }
    map.delete(cacheKey);
  }

  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const row = await prisma.aiCache.findUnique({ where: { cacheKey } });
      if (row && row.expiresAt.getTime() > now) {
        map.set(cacheKey, {
          payload: row.payload,
          expiresAt: row.expiresAt.getTime(),
        });
        pruneMemCache(map, now);
        return row.payload as T;
      }
    } catch {
      // ignore DB cache errors
    }
  }
  return null;
}

export async function setAiCache(
  cacheKey: string,
  feature: string,
  payload: unknown,
  ttlMinutes = 30
): Promise<void> {
  const now = Date.now();
  const expiresAt = now + ttlMinutes * 60 * 1000;
  const map = getMemCache();
  map.set(cacheKey, { payload, expiresAt });
  pruneMemCache(map, now);

  const prisma = getPrismaClient();
  if (prisma) {
    try {
      await prisma.aiCache.upsert({
        where: { cacheKey },
        update: { payload: payload as object, expiresAt: new Date(expiresAt), feature },
        create: { id: cacheKey, cacheKey, feature, payload: payload as object, expiresAt: new Date(expiresAt) },
      });
    } catch {
      // ignore DB cache write errors
    }
  }
}

export async function clearAiCache(featurePrefix?: string): Promise<void> {
  const map = getMemCache();
  if (!featurePrefix) {
    map.clear();
  } else {
    for (const k of Array.from(map.keys())) {
      if (k.includes(featurePrefix)) {
        map.delete(k);
      }
    }
  }

  const prisma = getPrismaClient();
  if (prisma) {
    try {
      if (featurePrefix) {
        await prisma.aiCache.deleteMany({
          where: { feature: { contains: featurePrefix } },
        });
      } else {
        await prisma.aiCache.deleteMany({});
      }
    } catch {
      // ignore DB cache clear errors
    }
  }
}
