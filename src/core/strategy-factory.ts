import { type RateLimitStrategy } from "./rate-limit";
import { FixedWindowStrategy } from "../strategies/fixed-window.strategy";
import { SlidingWindowStrategy } from "../strategies/sliding-window.strategy";
import { TokenBucketStrategy } from "../strategies/token-bucket.strategy";

export type RateLimitAlgorithm = "fixed-window" | "sliding-window" | "token-bucket";

const strategies: Record<RateLimitAlgorithm, RateLimitStrategy> = {
  "fixed-window": new FixedWindowStrategy(),
  "sliding-window": new SlidingWindowStrategy(),
  "token-bucket": new TokenBucketStrategy(),
};

export const getRateLimitStrategy = (algorithm: RateLimitAlgorithm): RateLimitStrategy => {
  return strategies[algorithm];
};
