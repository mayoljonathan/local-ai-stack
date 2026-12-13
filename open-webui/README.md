# Open WebUI

Compose runs the upstream container. Keep custom integration notes and versioned configuration here. The live database and uploads belong in `data/open-webui/`.

Open [the local interface](http://localhost:18000). On a new installation create the initial account and check that your Ollama models appear. Configure a server-side MCP connection using Streamable HTTP at `http://hardware-mcp:18100/mcp`. Existing installations may already have this connection. The address resolves from the WebUI container.

Enable the tools in a chat with a tool-capable model. Ask it to call `get_server_health` or `get_system_stats`. The other tools are `get_ollama_status`, `list_models`, `get_hardware_history` and `get_gpu_stats`. The last requires NVIDIA utilization, temperature, memory and power readings.
