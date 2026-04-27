# high-performance-rate-limiter-nodejs
A high-performance, scalable rate limiter built in Node.js, implementing multiple algorithms (Token Bucket, Sliding Window, Fixed Window) with a focus on low latency, high throughput, and production-grade system design.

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
