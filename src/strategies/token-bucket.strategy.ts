import { getRedisClient } from "../config/redis";
import {
  type RateLimitDecision,
  type RateLimitRequestContext,
  type RateLimitStrategy,
} from "../core/rate-limit";

export class TokenBucketStrategy implements RateLimitStrategy {
  public readonly algorithm = "token-bucket";

  public async consume(context: RateLimitRequestContext): Promise<RateLimitDecision> {
    const now = context.now ?? Date.now();
    const key = `rate-limit:${this.algorithm}:${context.identifier}`;
    const client = getRedisClient();
    const state = await client.hGetAll(key);

    const refillRatePerMs = context.limit / context.windowMs;
    const previousTokens = state.tokens ? Number(state.tokens) : context.limit;
    const previousUpdatedAt = state.updatedAt ? Number(state.updatedAt) : now;
    const replenishedTokens = Math.min(
      context.limit,
      previousTokens + Math.max(now - previousUpdatedAt, 0) * refillRatePerMs,
    );

    const allowed = replenishedTokens >= 1;
    const nextTokens = allowed ? replenishedTokens - 1 : replenishedTokens;
    const consumed = Math.max(context.limit - nextTokens, 0);
    const missingTokens = allowed ? 0 : 1 - replenishedTokens;
    const retryAfterMs = missingTokens > 0 ? Math.ceil(missingTokens / refillRatePerMs) : 0;

    await client
      .multi()
      .hSet(key, {
        tokens: nextTokens.toFixed(6),
        updatedAt: now.toString(),
      })
      .pExpire(key, context.windowMs)
      .exec();

    return {
      allowed,
      limit: context.limit,
      remaining: Math.max(Math.floor(nextTokens), 0),
      resetAt: now + Math.ceil((context.limit - nextTokens) / refillRatePerMs),
      retryAfterMs,
      current: Math.ceil(consumed),
    };
  }
}
