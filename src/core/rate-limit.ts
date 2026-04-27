export type RateLimitRequestContext = {
  identifier: string;
  limit: number;
  windowMs: number;
  now?: number;
};

export type RateLimitDecision = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterMs: number;
  current: number;
};

export interface RateLimitStrategy {
  readonly algorithm: string;
  consume(context: RateLimitRequestContext): Promise<RateLimitDecision>;
}
