import Redis from "ioredis";
import { AppError } from "@/server/http/errors";

export const MAX_MEMORY_RATE_LIMIT_KEYS = 5000;
const memoryStore = new Map<string, { count: number; resetAt: number }>();

function pruneMemoryStore(now: number) {
  if (memoryStore.size < MAX_MEMORY_RATE_LIMIT_KEYS) return;
  for (const [k, v] of memoryStore.entries()) {
    if (v.resetAt <= now) {
      memoryStore.delete(k);
    }
  }
  while (memoryStore.size >= MAX_MEMORY_RATE_LIMIT_KEYS) {
    const oldestKey = memoryStore.keys().next().value;
    if (!oldestKey) break;
    memoryStore.delete(oldestKey);
  }
}

let redisClient: Redis | null = null;

function getRedis(): Redis | null {
  if (process.env.NODE_ENV === "test") return null;
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (!redisClient) {
    redisClient = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });
    redisClient.on("error", () => {
      // Fallback sang memoryStore khi Redis local chưa bật
    });
  }
  return redisClient;
}

export async function checkRateLimit(options: {
  key: string;
  limit: number;
  windowSeconds: number;
  message?: string;
}): Promise<void> {
  const prefixedKey = `grada:rl:${options.key}`;
  const redis = getRedis();

  if (redis) {
    try {
      if (redis.status === "wait") {
        await redis.connect();
      }
      const count = await redis.incr(prefixedKey);
      if (count === 1) {
        await redis.expire(prefixedKey, options.windowSeconds);
      }
      if (count > options.limit) {
        throw new AppError(
          "RATE_LIMITED",
          options.message ?? "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.",
          429
        );
      }
      return;
    } catch (err) {
      if (err instanceof AppError) throw err;
      // Fallback memory nếu Redis chưa chạy
    }
  }

  const now = Date.now();
  const entry = memoryStore.get(prefixedKey);
  if (!entry || entry.resetAt <= now) {
    pruneMemoryStore(now);
    memoryStore.set(prefixedKey, {
      count: 1,
      resetAt: now + options.windowSeconds * 1000,
    });
    return;
  }

  entry.count += 1;
  if (entry.count > options.limit) {
    throw new AppError(
      "RATE_LIMITED",
      options.message ?? "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.",
      429
    );
  }
}

export function clearMemoryRateLimits() {
  memoryStore.clear();
}

export function getMemoryRateLimitSize(): number {
  return memoryStore.size;
}
