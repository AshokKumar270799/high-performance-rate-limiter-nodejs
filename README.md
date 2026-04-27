# high-performance-rate-limiter-nodejs

A production-oriented Node.js rate limiter built with Express and Redis. The project demonstrates multiple rate limiting algorithms, shared-state coordination through Redis, low-latency request handling, and a modular architecture that can be extended for real backend systems.

## Overview

This repository focuses on the engineering concerns that matter in production:

- pluggable rate limiting strategies
- Redis-backed shared coordination across concurrent workers
- predictable request headers and rejection behavior
- environment-driven configuration
- lightweight benchmarking and unit testing
- minimal structured logging for operability

## Features

- Express API with `/health` and protected application routes
- Redis client reuse with connection lifecycle handling
- Fixed Window strategy for simple low-overhead enforcement
- Sliding Window strategy for smoother request distribution
- Token Bucket strategy for burst-friendly throttling
- Strategy factory for dynamic algorithm selection
- Cluster-based concurrency support for multi-core hosts
- Pipelined Redis operations to reduce round trips
- Node test-based unit tests for core algorithms
- Built-in benchmark script for latency and throughput measurements

## Algorithms Explained

### Fixed Window

Requests are counted inside a discrete time bucket such as 60 seconds. It is simple and fast, but traffic can spike at window boundaries because users may consume the full limit at the end of one window and the beginning of the next.

### Sliding Window

Requests are stored in a Redis sorted set with timestamps. The limiter removes expired entries and evaluates only requests that fall within the active rolling window. This is more accurate than fixed windows, but it uses more Redis memory and command work.

### Token Bucket

Each client has a bucket that refills at a steady rate over time. Requests consume tokens from the bucket. This allows short bursts while still enforcing a long-term average rate, which is often a good balance for user-facing APIs.

## Architecture

```text
                   +----------------------+
                   |   Incoming Clients   |
                   +----------+-----------+
                              |
                              v
                   +----------------------+
                   |  Node.js Cluster     |
                   |  Express Workers     |
                   +----------+-----------+
                              |
                +-------------+-------------+
                |                           |
                v                           v
      +---------------------+     +----------------------+
      | Rate Limiter        |     | Health / App Routes  |
      | Middleware          |     | and Response Layer   |
      +----------+----------+     +----------------------+
                 |
                 v
      +----------------------------+
      | Strategy Factory           |
      | fixed | sliding | bucket   |
      +-----------+----------------+
                  |
                  v
      +----------------------------+
      | Redis Shared State         |
      | counters | zsets | hashes  |
      +----------------------------+
```

### Request Flow

1. A worker process receives the HTTP request.
2. The middleware extracts an identifier, usually the client IP.
3. The configured strategy is resolved through the factory.
4. Redis stores or updates algorithm state.
5. The middleware sets rate-limit headers and either forwards the request or returns `429`.

## Project Structure

```text
src/
  config/        environment and Redis configuration
  core/          shared contracts, app assembly, strategy factory
  middleware/    HTTP middleware for rate limiting
  strategies/    fixed window, sliding window, token bucket
  tests/         unit tests
  utils/         logging and benchmarking utilities
```

## Setup Instructions

### Prerequisites

- Node.js 22+
- Redis 7+ available at `REDIS_URL`

### Install

```bash
npm install
cp .env.example .env
```

### Environment Variables

```env
PORT=3000
REDIS_URL=redis://127.0.0.1:6379
RATE_LIMIT_STRATEGY=fixed-window
RATE_LIMIT_LIMIT=100
RATE_LIMIT_WINDOW_MS=60000
ENABLE_CLUSTER=true
WORKER_COUNT=4
```

### Run

```bash
npm run dev
```

### Build

```bash
npm run build
```

### Test

```bash
npm test
```

### Benchmark

Start the service and run:

```bash
BENCHMARK_URL=http://127.0.0.1:3000/ npm run benchmark
```

## Benchmark Results

This workspace does not include a local `redis-server` binary, so validated benchmark numbers were not generated here. The repository includes a benchmark runner that outputs results in this format:

```json
{
  "targetUrl": "http://127.0.0.1:3000/",
  "durationMs": 10000,
  "concurrency": 50,
  "totalRequests": 0,
  "successfulRequests": 0,
  "failedRequests": 0,
  "requestsPerSecond": 0,
  "latency": {
    "averageMs": 0,
    "p95Ms": 0,
    "maxMs": 0
  }
}
```

For production evaluation, run the benchmark on the target deployment shape and record:

- requests per second at fixed concurrency
- p95 and max latency
- Redis CPU and memory behavior
- worker count scaling efficiency

## Trade-offs

- Fixed Window is cheapest operationally, but least fair near boundaries.
- Sliding Window improves fairness, but increases Redis command and memory cost.
- Token Bucket handles bursts well, but requires careful refill calculations.
- Cluster mode improves CPU utilization, but adds process management overhead.
- Redis centralization makes scaling easy across workers, but introduces a dependency on Redis availability and latency.

## Roadmap Ideas

- Lua scripting for stronger atomicity across more complex strategies
- per-route and per-tenant policy overrides
- Prometheus metrics and distributed tracing
- circuit breaking or graceful degradation when Redis is unavailable
- integration tests against a real Redis container
