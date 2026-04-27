import { getRedisClient } from "../config/redis";
import {
  type RateLimitDecision,
  type RateLimitRequestContext,
  type RateLimitStrategy,
} from "../core/rate-limit";

export class FixedWindowStrategy implements RateLimitStrategy {
  public readonly algorithm = "fixed-window";

  public async consume(context: RateLimitRequestContext): Promise<RateLimitDecision> {
    const now = context.now ?? Date.now();
    const windowStart = now - (now % context.windowMs);
    const key = `rate-limit:${this.algorithm}:${context.identifier}:${windowStart}`;
    const client = getRedisClient();
    const [_, current, ttl] = (await client
      .multi()
      .set(key, "0", {
        PX: context.windowMs,
        NX: true,
      })
      .incr(key)
      .pTTL(key)
      .exec()) as unknown as [string | null, number, number];
    const resetAt = ttl > 0 ? now + ttl : windowStart + context.windowMs;

    return {
      allowed: current <= context.limit,
      limit: context.limit,
      remaining: Math.max(context.limit - current, 0),
      resetAt,
      retryAfterMs: current <= context.limit ? 0 : Math.max(resetAt - now, 0),
      current,
    };
  }
}
