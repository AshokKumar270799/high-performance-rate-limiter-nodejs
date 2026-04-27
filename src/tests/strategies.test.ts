import assert from "node:assert/strict";
import test, { mock } from "node:test";

import * as redisModule from "../config/redis";
import { FixedWindowStrategy } from "../strategies/fixed-window.strategy";
import { SlidingWindowStrategy } from "../strategies/sliding-window.strategy";
import { TokenBucketStrategy } from "../strategies/token-bucket.strategy";

type SortedSetEntry = {
  score: number;
  value: string;
};

class FakeRedisClient {
  private readonly strings = new Map<string, { value: string; expiresAt?: number }>();

  private readonly hashes = new Map<string, Record<string, string>>();

  private readonly sortedSets = new Map<string, SortedSetEntry[]>();

  private now = 0;

  public setNow(now: number) {
    this.now = now;
  }

  public multi() {
    const operations: Array<() => unknown> = [];
    const chain = {
      set: (key: string, value: string, options: { PX: number; NX: boolean }) => {
        operations.push(() => this.set(key, value, options));
        return chain;
      },
      incr: (key: string) => {
        operations.push(() => this.incr(key));
        return chain;
      },
      pTTL: (key: string) => {
        operations.push(() => this.pTTL(key));
        return chain;
      },
      zRemRangeByScore: (key: string, min: number, max: number) => {
        operations.push(() => this.zRemRangeByScore(key, min, max));
        return chain;
      },
      zCard: (key: string) => {
        operations.push(() => this.zCard(key));
        return chain;
      },
      zAdd: (key: string, entry: SortedSetEntry) => {
        operations.push(() => this.zAdd(key, entry));
        return chain;
      },
      pExpire: (key: string, ttlMs: number) => {
        operations.push(() => this.pExpire(key, ttlMs));
        return chain;
      },
      hSet: (key: string, values: Record<string, string>) => {
        operations.push(() => this.hSet(key, values));
        return chain;
      },
      exec: async () => operations.map((operation) => operation()),
    };

    return chain;
  }

  public async hGetAll(key: string) {
    return this.hashes.get(key) ?? {};
  }

  public async zRangeWithScores(key: string, start: number, end: number) {
    const entries = [...(this.sortedSets.get(key) ?? [])].sort((left, right) => left.score - right.score);
    const normalizedEnd = end < 0 ? entries.length : end + 1;

    return entries.slice(start, normalizedEnd);
  }

  private set(key: string, value: string, options: { PX: number; NX: boolean }) {
    if (options.NX && this.strings.has(key)) {
      return null;
    }

    this.strings.set(key, {
      value,
      expiresAt: this.now + options.PX,
    });

    return "OK";
  }

  private incr(key: string) {
    const current = this.strings.get(key);
    const nextValue = Number(current?.value ?? "0") + 1;

    this.strings.set(key, {
      value: nextValue.toString(),
      expiresAt: current?.expiresAt,
    });

    return nextValue;
  }

  private pTTL(key: string) {
    const current = this.strings.get(key);

    if (!current?.expiresAt) {
      return -1;
    }

    return current.expiresAt - this.now;
  }

  private zRemRangeByScore(key: string, min: number, max: number) {
    const entries = this.sortedSets.get(key) ?? [];
    const filteredEntries = entries.filter((entry) => entry.score < min || entry.score > max);
    this.sortedSets.set(key, filteredEntries);

    return entries.length - filteredEntries.length;
  }

  private zCard(key: string) {
    return (this.sortedSets.get(key) ?? []).length;
  }

  private zAdd(key: string, entry: SortedSetEntry) {
    const entries = this.sortedSets.get(key) ?? [];
    entries.push(entry);
    this.sortedSets.set(key, entries);

    return 1;
  }

  private pExpire(key: string, ttlMs: number) {
    const stringValue = this.strings.get(key);

    if (stringValue) {
      this.strings.set(key, {
        ...stringValue,
        expiresAt: this.now + ttlMs,
      });
    }

    if (this.sortedSets.has(key)) {
      return 1;
    }

    if (this.hashes.has(key)) {
      return 1;
    }

    return 1;
  }

  private hSet(key: string, values: Record<string, string>) {
    this.hashes.set(key, values);
    return 1;
  }
}

test("fixed window strategy blocks requests beyond limit", async (context) => {
  const fakeRedisClient = new FakeRedisClient();
  const getRedisClientMock = mock.method(redisModule, "getRedisClient", () => fakeRedisClient as never);
  context.after(() => getRedisClientMock.mock.restore());

  fakeRedisClient.setNow(1_000);
  const strategy = new FixedWindowStrategy();

  const firstDecision = await strategy.consume({
    identifier: "user-1",
    limit: 2,
    windowMs: 1_000,
    now: 1_000,
  });
  const thirdDecision = await strategy.consume({
    identifier: "user-1",
    limit: 2,
    windowMs: 1_000,
    now: 1_000,
  });
  const blockedDecision = await strategy.consume({
    identifier: "user-1",
    limit: 2,
    windowMs: 1_000,
    now: 1_000,
  });

  assert.equal(firstDecision.allowed, true);
  assert.equal(thirdDecision.allowed, true);
  assert.equal(blockedDecision.allowed, false);
  assert.equal(blockedDecision.retryAfterMs, 1_000);
});

test("sliding window strategy evicts expired entries", async (context) => {
  const fakeRedisClient = new FakeRedisClient();
  const getRedisClientMock = mock.method(redisModule, "getRedisClient", () => fakeRedisClient as never);
  context.after(() => getRedisClientMock.mock.restore());

  const strategy = new SlidingWindowStrategy();

  fakeRedisClient.setNow(1_000);
  await strategy.consume({
    identifier: "user-2",
    limit: 1,
    windowMs: 1_000,
    now: 1_000,
  });

  fakeRedisClient.setNow(2_001);
  const decision = await strategy.consume({
    identifier: "user-2",
    limit: 1,
    windowMs: 1_000,
    now: 2_001,
  });

  assert.equal(decision.allowed, true);
  assert.equal(decision.current, 1);
});

test("token bucket strategy refills tokens over time", async (context) => {
  const fakeRedisClient = new FakeRedisClient();
  const getRedisClientMock = mock.method(redisModule, "getRedisClient", () => fakeRedisClient as never);
  context.after(() => getRedisClientMock.mock.restore());

  const strategy = new TokenBucketStrategy();

  fakeRedisClient.setNow(0);
  await strategy.consume({
    identifier: "user-3",
    limit: 2,
    windowMs: 2_000,
    now: 0,
  });
  await strategy.consume({
    identifier: "user-3",
    limit: 2,
    windowMs: 2_000,
    now: 0,
  });
  const blockedDecision = await strategy.consume({
    identifier: "user-3",
    limit: 2,
    windowMs: 2_000,
    now: 0,
  });

  fakeRedisClient.setNow(1_000);
  const refilledDecision = await strategy.consume({
    identifier: "user-3",
    limit: 2,
    windowMs: 2_000,
    now: 1_000,
  });

  assert.equal(blockedDecision.allowed, false);
  assert.equal(refilledDecision.allowed, true);
});
