import { registerDiagnostics } from "./tools/diagnostics.js";
import { registerOllama } from "./tools/ollama.js";
import { endpoint } from "./config.js";
import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { registerHardware } from "./tools/hardware.js";

const app = express();
app.use(express.json({ limit: "64kb" }));
app.post(endpoint.pathname, async (req, res) => {
  if (req.headers.origin) return void res.sendStatus(403);
  const server = new McpServer({ name: "hardware-mcp", version: "1.0.0" });
  registerHardware(server);
  registerOllama(server);
  registerDiagnostics(server);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  res.on("close", () => {
    void server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});
app.all(endpoint.pathname, (_, res) => {
  res.set("Allow", "POST").sendStatus(405);
});
app.listen(Number(endpoint.port), "0.0.0.0");
