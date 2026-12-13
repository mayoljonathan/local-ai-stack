import { z } from "zod";
const url = z.url({ protocol: /^https?$/ });
export const config = z
  .object({
    OLLAMA_BASE_URL: url,
    PROMETHEUS_URL: url,
    COLLECTOR_URL: url,
    GRAFANA_URL: url,
    OPEN_WEBUI_URL: url,
    HARDWARE_MCP_URL: url,
  })
  .parse(process.env);
export const endpoint = new URL(config.HARDWARE_MCP_URL);
if (!endpoint.port || endpoint.port === "0")
  throw Error("HARDWARE_MCP_URL requires an explicit non-default port");
