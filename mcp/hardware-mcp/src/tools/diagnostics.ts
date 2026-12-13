import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { listModels } from "../services/ollama.js";
import { health } from "../services/health.js";
import { systemStats, history } from "../services/prometheus.js";

async function report(read: () => Promise<unknown>, message: string) {
  try {
    return {
      content: [{ type: "text" as const, text: JSON.stringify(await read()) }],
    };
  } catch (error) {
    console.error(error);
    return {
      isError: true,
      content: [{ type: "text" as const, text: message }],
    };
  }
}

export function registerDiagnostics(server: McpServer) {
  const annotations = { readOnlyHint: true };
  server.registerTool(
    "get_system_stats",
    {
      annotations,
      inputSchema: {},
      description:
        "Current host CPU, RAM, uptime and disk capacity and free space in bytes.",
    },
    () =>
      report(
        systemStats,
        "System readings unavailable. Check the host sampler and Prometheus.",
      ),
  );
  server.registerTool(
    "list_models",
    {
      annotations,
      inputSchema: {},
      description:
        "List installed Ollama models including unloaded models, sizes and quantization.",
    },
    () => report(listModels, "Cannot read installed models from Ollama."),
  );
  server.registerTool(
    "get_server_health",
    {
      annotations,
      inputSchema: {},
      description:
        "Check Ollama, Open WebUI, Grafana, Prometheus, collector reachability and sampler freshness via Prometheus.",
    },
    () => report(health, "Service checks failed."),
  );
  server.registerTool(
    "get_hardware_history",
    {
      annotations,
      inputSchema: {
        minutes: z
          .number()
          .int()
          .min(1)
          .max(1440)
          .default(30)
          .describe("Lookback in minutes, 1 to 1440"),
      },
      description:
        "Min, max and average GPU, VRAM, temperature, power, CPU and RAM over available Prometheus samples. Check first and last timestamps for partial coverage.",
    },
    ({ minutes }) =>
      report(
        () => history(minutes),
        "No hardware history available for this interval. Check Prometheus.",
      ),
  );
}
