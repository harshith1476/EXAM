/**
 * Load test script simulating 500 concurrent students against the local server.
 * Usage: npx tsx src/scripts/loadTest.ts
 */
const BASE_URL = process.env.BASE_URL || 'http://localhost:5000';
const CONCURRENCY = 500;

async function runHealthBurst() {
  const start = Date.now();
  const results = await Promise.allSettled(
    Array.from({ length: CONCURRENCY }, () =>
      fetch(`${BASE_URL}/api/health`).then((r) => r.status)
    )
  );
  const ok = results.filter((r) => r.status === 'fulfilled' && r.value === 200).length;
  const elapsed = Date.now() - start;
  console.log(`Load test (${CONCURRENCY} concurrent requests): ${ok}/${CONCURRENCY} succeeded in ${elapsed}ms`);
}

runHealthBurst().catch((err) => {
  console.error('Load test failed:', err);
  process.exit(1);
});
