# Architecture

The stack runs on one computer. Docker Compose manages five containers. Ollama, the hardware sampler and optional Tailscale Serve run on the host. A local browser can use the stack even when Tailscale is disconnected.

## Local and remote access

An authorized device on the tailnet can reach Open WebUI and Grafana over HTTPS. Tailscale Serve terminates HTTPS on the host and forwards each request over HTTP to the matching loopback port. A browser on the host can use those same ports directly.

```mermaid
flowchart TB
    Remote["Phone or laptop on the tailnet"]
    Remote -->|"HTTPS 18000 or 18001"| Serve
    subgraph Host["Stack host"]
        Serve["Tailscale Serve"]
        Local["Local browser"]
        Serve --> Web["127.0.0.1:18000"]
        Serve --> Dash["127.0.0.1:18001"]
        Local --> Web
        Local --> Dash
        Local --> Metrics["127.0.0.1:18002"]
        Web --> UI["Open WebUI :8080"]
        Dash --> Grafana["Grafana :3000"]
        Metrics --> Prom["Prometheus :9090"]
    end
    classDef container fill:#e0f2fe,stroke:#0369a1,color:#0c4a6e
    class UI,Grafana,Prom container
```

Both Serve routes are optional. The [Tailscale guide](tailscale.md) covers access policy, sign-in, verification and removal. Compose manages the loopback bindings separately from Serve. Stopping the containers leaves the Serve routes configured.

Prometheus has a local browser endpoint on port `18002`. It has no Serve route. Hardware MCP and the collector have no published host ports. Remote users access their results through WebUI or Grafana. Ollama also has no Serve route.

## Chat and monitoring

Arrows point from the component making a request to the service or file it uses. Blue boxes represent Docker containers. Ollama and the sampler run on the host.

```mermaid
flowchart TB
    UI["Open WebUI"] -->|"Chat"| Ollama(["Ollama :11434"])
    UI -->|"Tool calls"| MCP["Hardware MCP"]
    MCP -->|"Model status"| Ollama
    MCP -->|"Hardware queries"| Prom["Prometheus"]
    Grafana["Grafana"] -->|"Dashboard queries"| Prom
    Prom -->|"Scrape every 5 s"| Collector["Collector"]
    Collector -->|"Loaded models"| Ollama
    Collector -->|"Reads"| Sample[("current.json")]
    Sampler(["Windows or Unix sampler"]) -->|"Writes"| Sample
    classDef container fill:#e0f2fe,stroke:#0369a1,color:#0c4a6e
    class UI,MCP,Prom,Grafana,Collector container
```

The root `compose.yaml` includes `monitoring/compose.yaml`. Start the project from the repository root so all services use the same `.env`.

| Network      | Members                                      | Purpose                                                                        |
| ------------ | -------------------------------------------- | ------------------------------------------------------------------------------ |
| `default`    | Open WebUI, hardware MCP                     | WebUI calls `http://hardware-mcp:18100/mcp` for tools.                         |
| `monitoring` | Hardware MCP, Grafana, Prometheus, collector | Grafana and MCP query Prometheus. Prometheus scrapes `collector:9108/metrics`. |

Hardware MCP joins both networks. Its health tool also checks WebUI, Grafana, the collector, Prometheus, Ollama and sample freshness. The diagram omits those probes for readability.

Containers reach Ollama at `http://host.docker.internal:11434` by default. Docker Desktop supplies that hostname. The [native Linux setup](installation.md#macos-and-linux) uses `compose.linux.yaml` to map it to the host gateway.

## Host adapters

The Windows PowerShell and Unix Python samplers publish the same JSON fields to `data/monitoring/current.json` about every five seconds by replacing a temporary file. The collector marks samples stale after 25 seconds. Windows disks use drive letters. The Unix adapter reports the root filesystem. GPU fields are optional and come from NVIDIA GPU 0. New adapters should omit unavailable fields and keep measurement units consistent.

The collector reads Ollama's loaded model list independently, so model metrics can continue when a sampler stops. The MCP server queries Prometheus for up to 24 hours of hardware history.

## Persistence

| Location           | Contents                                                                                |
| ------------------ | --------------------------------------------------------------------------------------- |
| `.env`             | Service endpoints, WebUI secret, initial Grafana password and optional volume overrides |
| `data/open-webui/` | Database, uploads and model cache                                                       |
| `data/monitoring/` | Recent samples and sampler state                                                        |
| `history` volume   | Prometheus measurements                                                                 |
| `ui` volume        | Grafana database and settings                                                           |

New installations create project volumes. To reuse existing Docker volumes, set `EXTERNAL_MONITOR_VOLUMES=true`, `HISTORY_VOLUME` and `GRAFANA_VOLUME` in the private environment file. Both volumes must exist. Keep these settings when migrating an existing deployment.

Before relocating, stop both the sampler and containers. Back up the private environment, WebUI directory including symbolic links and both named volumes. The Git repository alone cannot restore chats or dashboards. Avoid `docker compose down -v` when retaining local volumes. Image tags are rolling, so record image digests before upgrading.
