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
    const resetAt = windowStart + context.windowMs;
    const key = `rate-limit:${this.algorithm}:${context.identifier}:${windowStart}`;
    const client = getRedisClient();

    const current = await client.incr(key);

    if (current === 1) {
      await client.pExpire(key, context.windowMs);
    }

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
