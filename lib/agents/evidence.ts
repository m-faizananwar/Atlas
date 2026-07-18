export const incidentEvidence = {
  commits: [
    { id: "commit-8d41c2a", sha: "8d41c2a", message: "read checkout cache from v2 namespace", file: "src/cache.js" },
    { id: "commit-6f22ab1", sha: "6f22ab1", message: "prepare checkout cache migration", file: "src/cache.js" },
  ],
  deployEvents: [
    { id: "deploy-v2.8.0", at: "11:42:00Z", release: "v2.8.0", commit: "8d41c2a", status: "completed" },
    { id: "migration-cache-v2", at: "11:42:08Z", detail: "v2 namespace migration completed; warm population remains asynchronous" },
  ],
  flagEvents: [
    { id: "flag-cache-v2", at: "11:42:16Z", flag: "cache_v2", enabled: true, rollout: 100, actor: "release-bot" },
  ],
  metrics: [
    { id: "metric-checkout-window", window: "11:41:30Z..11:43:00Z", p95BeforeMs: 240, p95AfterMs: 842, errorsBeforePercent: 0.2, errorsAfterPercent: 7.8 },
  ],
  logs: [
    { id: "log-cache-miss-01", at: "11:42:19Z", service: "checkout-service", message: "cache miss namespace=checkout:v2 order=order-42; falling through to synchronous database read" },
    { id: "log-db-pool-01", at: "11:42:24Z", service: "checkout-service", message: "database pool wait exceeded 500ms" },
  ],
} as const;
