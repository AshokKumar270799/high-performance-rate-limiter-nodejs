import { randomUUID } from "node:crypto";

import { getRedisClient } from "../config/redis";
import {
  type RateLimitDecision,
  type RateLimitRequestContext,
  type RateLimitStrategy,
} from "../core/rate-limit";

export class SlidingWindowStrategy implements RateLimitStrategy {
  public readonly algorithm = "sliding-window";

  public async consume(context: RateLimitRequestContext): Promise<RateLimitDecision> {
    const now = context.now ?? Date.now();
    const windowStart = now - context.windowMs;
    const key = `rate-limit:${this.algorithm}:${context.identifier}`;
    const client = getRedisClient();
    const [, current] = (await client
      .multi()
      .zRemRangeByScore(key, 0, windowStart)
      .zCard(key)
      .exec()) as unknown as [number, number];

    if (current >= context.limit) {
      const oldest = await client.zRangeWithScores(key, 0, 0);
      const resetAt = oldest[0] ? Number(oldest[0].score) + context.windowMs : now + context.windowMs;

      return {
        allowed: false,
        limit: context.limit,
        remaining: 0,
        resetAt,
        retryAfterMs: Math.max(resetAt - now, 0),
        current,
      };
    }

    await client
      .multi()
      .zAdd(key, {
        score: now,
        value: `${now}:${randomUUID()}`,
      })
      .pExpire(key, context.windowMs)
      .exec();

    return {
      allowed: true,
      limit: context.limit,
      remaining: Math.max(context.limit - (current + 1), 0),
      resetAt: now + context.windowMs,
      retryAfterMs: 0,
      current: current + 1,
    };
  }
}
