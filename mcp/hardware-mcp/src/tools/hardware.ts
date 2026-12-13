import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { readMonitor } from "../services/prometheus.js";

export function registerHardware(server: McpServer) {
  server.registerTool(
    "get_gpu_stats",
    {
      description:
        "Read current GPU 0 utilization, temperature, VRAM, power, CPU and RAM usage.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      try {
        const { scrapedAt, value } = await readMonitor();
        const stats = {
          scrapedAt,
          gpuPercent: value("gpu_pct"),
          temperatureC: value("temp"),
          vramUsedMiB: value("used_mib"),
          vramTotalMiB: value("total_mib"),
          powerWatts: value("watts"),
          cpuPercent: value("cpu_pct"),
          ramPercent: value("ram_pct"),
        };
        return { content: [{ type: "text", text: JSON.stringify(stats) }] };
      } catch (error) {
        console.error(error);
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "Live readings unavailable. Check Prometheus and the hardware sampler.",
            },
          ],
        };
      }
    },
  );
}
