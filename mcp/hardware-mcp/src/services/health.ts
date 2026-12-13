import { config } from "../config.js";
import { readMonitor } from "./prometheus.js";
import { readOllamaStatus } from "./ollama.js";

async function probe(url: string) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(3500),
    redirect: "error",
  });
  await response.body?.cancel();
  if (!response.ok) throw Error("HTTP " + response.status);
}

export async function health() {
  const checks = {
    ollama: readOllamaStatus(),
    prometheus: probe(new URL("/-/ready", config.PROMETHEUS_URL).href),
    collector: probe(new URL("/metrics", config.COLLECTOR_URL).href),
    grafana: probe(new URL("/api/health", config.GRAFANA_URL).href),
    openWebUI: probe(new URL("/health", config.OPEN_WEBUI_URL).href),
    sampler: readMonitor(),
  };
  const results = await Promise.allSettled(Object.values(checks));
  return {
    checkedAt: new Date().toISOString(),
    healthy: results.every((r) => r.status === "fulfilled"),
    checks: Object.fromEntries(
      Object.keys(checks).map((name, i) => [
        name,
        results[i].status === "fulfilled" ? "ok" : "unavailable",
      ]),
    ),
  };
}
