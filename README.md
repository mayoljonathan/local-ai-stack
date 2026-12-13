# Local AI Stack

Run Open WebUI against a host Ollama installation and inspect that same machine from chat. A read-only hardware MCP server reports model status, system usage and recent measurements from Prometheus. Grafana displays live and historical metrics.

[Installation](docs/installation.md) · [Architecture](docs/architecture.md) · [Open WebUI setup](open-webui/README.md) · [Troubleshooting](docs/troubleshooting.md)

## Windows quick start

Install Docker Desktop with Linux containers and Ollama. Run the following commands from the repository root in Windows PowerShell. For a new installation, copy `.env.example` to `.env` and replace both example secrets first. Keep an existing `.env` intact.

```powershell
.\scripts\Start.ps1
.\scripts\Status.ps1
```

After Open WebUI reports healthy and Prometheus has collected samples, run `.\tests\test-hardware-mcp.ps1`. Add `-Gpu` for NVIDIA hardware with complete telemetry. Run `.\scripts\Stop.ps1` to stop the sampler and all five containers. Ollama runs independently.

## macOS and Linux

Use [the Unix setup](docs/installation.md#macos-and-linux) to run Compose and the Python sampler on the host. CPU, RAM, uptime and root disk readings work independently of NVIDIA tools. Apple GPU metrics are not implemented.

| Service      | Local address                                                 |
| ------------ | ------------------------------------------------------------- |
| Open WebUI   | [localhost:18000](http://localhost:18000)                     |
| Grafana      | [Monitor dashboard](http://localhost:18001/d/monitor/monitor) |
| Prometheus   | [Scrape targets](http://localhost:18002/targets)              |
| Hardware MCP | `http://hardware-mcp:18100/mcp` inside Docker                 |

## Private remote access

Use [Tailscale Serve](docs/tailscale.md) to open WebUI and Grafana from a phone or another computer on your tailnet. The guide covers existing routes, new installations and how to remove access. Docker ports stay bound to loopback.

## Development

Open the repository root in Cursor or VS Code with the Prettier extension. TypeScript, JSON and JSONC format on save. The Node package and pinned formatter live in `mcp/hardware-mcp`.

```sh
cd mcp/hardware-mcp
npm ci
npm run format:check
npm run build
```

After editing the MCP server, run `docker compose up -d --build hardware-mcp` from the repository root. Runtime files under `data/` and credentials in `.env` stay out of Git.
