const benchmarkConfig = {
  targetUrl: process.env.BENCHMARK_URL ?? "http://127.0.0.1:3000/",
  concurrency: Number(process.env.BENCHMARK_CONCURRENCY ?? "50"),
  durationMs: Number(process.env.BENCHMARK_DURATION_MS ?? "10000"),
};

const latencies: number[] = [];

let successfulRequests = 0;
let failedRequests = 0;

const calculatePercentile = (values: number[], percentile: number) => {
  if (values.length === 0) {
    return 0;
  }

  const sortedValues = [...values].sort((left, right) => left - right);
  const index = Math.min(
    sortedValues.length - 1,
    Math.ceil((percentile / 100) * sortedValues.length) - 1,
  );

  return sortedValues[index];
};

const runWorker = async (endTime: number) => {
  while (Date.now() < endTime) {
    const startedAt = performance.now();

    try {
      const response = await fetch(benchmarkConfig.targetUrl);
      const latency = performance.now() - startedAt;

      latencies.push(latency);

      if (response.ok) {
        successfulRequests += 1;
      } else {
        failedRequests += 1;
      }
    } catch {
      failedRequests += 1;
    }
  }
};

const main = async () => {
  const startedAt = Date.now();
  const endTime = startedAt + benchmarkConfig.durationMs;

  await Promise.all(
    Array.from({ length: benchmarkConfig.concurrency }, () => runWorker(endTime)),
  );

  const totalRequests = successfulRequests + failedRequests;
  const totalDurationSeconds = (Date.now() - startedAt) / 1000;
  const averageLatencyMs =
    latencies.length > 0 ? latencies.reduce((sum, value) => sum + value, 0) / latencies.length : 0;

  console.log(
    JSON.stringify(
      {
        targetUrl: benchmarkConfig.targetUrl,
        durationMs: benchmarkConfig.durationMs,
        concurrency: benchmarkConfig.concurrency,
        totalRequests,
        successfulRequests,
        failedRequests,
        requestsPerSecond: totalDurationSeconds > 0 ? totalRequests / totalDurationSeconds : 0,
        latency: {
          averageMs: averageLatencyMs,
          p95Ms: calculatePercentile(latencies, 95),
          maxMs: latencies.length > 0 ? Math.max(...latencies) : 0,
        },
      },
      null,
      2,
    ),
  );
};

main().catch((error) => {
  console.error("Benchmark failed", error);
  process.exit(1);
});
