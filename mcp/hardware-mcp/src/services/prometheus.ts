import { config } from "../config.js";
import { z } from "zod";

const responseSchema = z.object({
  status: z.literal("success"),
  data: z.object({
    resultType: z.literal("matrix"),
    result: z.array(
      z.object({
        metric: z.object({ __name__: z.string() }),
        values: z.array(z.tuple([z.number(), z.string().min(1)])).nonempty(),
      }),
    ),
  }),
});

async function samples(window: string) {
  const url = new URL("/api/v1/query", config.PROMETHEUS_URL);
  // Use raw samples to retain scrape timestamps.
  url.searchParams.set(
    "query",
    '{job="monitor",__name__=~"monitor_(sampler_up|gpu_pct|used_mib|total_mib|temp|watts|cpu_pct|ram_pct|uptime_seconds|ram_(free|total)_bytes|disk_([a-z]|root)_(free|total)_bytes)"}[' +
      window +
      "]",
  );
  const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!response.ok) throw Error("Prometheus unavailable");
  return responseSchema.parse(await response.json()).data.result;
}

export async function readMonitor() {
  const rows = await samples("20s");
  const latest = new Map(
    rows.map((row) => [row.metric.__name__, row.values.at(-1)!]),
  );
  const sample = latest.get("monitor_sampler_up");
  if (
    !sample ||
    Number(sample[1]) !== 1 ||
    Math.abs(Date.now() / 1000 - sample[0]) > 20
  )
    throw Error("Sampler unavailable");
  function value(key: string) {
    const pair = latest.get("monitor_" + key);
    if (!pair || pair[0] !== sample![0] || !Number.isFinite(Number(pair[1])))
      throw Error("Missing reading");
    return Number(pair[1]);
  }
  return {
    scrapedAt: new Date(sample[0] * 1000).toISOString(),
    value,
    keys: [...latest.keys()],
  };
}

export async function systemStats() {
  const { scrapedAt, value, keys } = await readMonitor();
  const disks = keys.flatMap((key) => {
    const match = /^monitor_disk_([a-z]|root)_total_bytes$/.exec(key);
    if (!match) return [];
    const drive = match[1];
    return [
      {
        drive: drive === "root" ? "/" : drive.toUpperCase() + ":",
        totalBytes: value("disk_" + drive + "_total_bytes"),
        freeBytes: value("disk_" + drive + "_free_bytes"),
      },
    ];
  });
  return {
    scrapedAt,
    cpuPercent: value("cpu_pct"),
    ramPercent: value("ram_pct"),
    ramTotalBytes: value("ram_total_bytes"),
    ramFreeBytes: value("ram_free_bytes"),
    uptimeSeconds: value("uptime_seconds"),
    disks,
  };
}

const metrics: Record<string, string> = {
  gpu_pct: "gpuPercent",
  temp: "temperatureC",
  used_mib: "vramUsedMiB",
  watts: "powerWatts",
  cpu_pct: "cpuPercent",
  ram_pct: "ramPercent",
};
export async function history(minutes: number) {
  const rows = await samples(minutes + "m");
  const summary: Record<string, unknown> = {};
  for (const row of rows) {
    const name = metrics[row.metric.__name__.slice(8)];
    if (!name) continue;
    const points = row.values.filter(([, v]) => Number.isFinite(Number(v)));
    if (!points.length) continue;
    const values = points.map(([, v]) => Number(v));
    summary[name] = {
      samples: values.length,
      firstAt: new Date(points[0][0] * 1000).toISOString(),
      lastAt: new Date(points.at(-1)![0] * 1000).toISOString(),
      min: Math.min(...values),
      max: Math.max(...values),
      average: Number(
        (values.reduce((a, b) => a + b, 0) / values.length).toFixed(2),
      ),
    };
  }
  if (!Object.keys(summary).length) throw Error("No samples");
  return { requestedMinutes: minutes, summary };
}
