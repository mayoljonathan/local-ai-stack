import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { readOllamaStatus } from "../services/ollama.js";

export function registerOllama(server: McpServer) {
  server.registerTool(
    "get_ollama_status",
    {
      description:
        "List currently loaded Ollama models, allocated context window in tokens, model memory, VRAM allocation and CPU/GPU placement. An empty list means Ollama is idle.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      try {
        const status = await readOllamaStatus();
        return { content: [{ type: "text", text: JSON.stringify(status) }] };
      } catch (error) {
        console.error(error);
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "Cannot read Ollama runtime status. Check Ollama and its connection to hardware-mcp.",
            },
          ],
        };
      }
    },
  );
}
