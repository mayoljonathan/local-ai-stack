# Architecture

One Compose project loads monitoring services from `monitoring/compose.yaml`. Start it from the repository root so both files use the same environment.

```mermaid
flowchart LR
    UI[Open WebUI] --> Ollama
    UI --> MCP[Hardware MCP]
    MCP --> Ollama
    MCP --> Prometheus
    Grafana --> Prometheus
    Prometheus --> Collector
    Collector --> Ollama
    Sampler[Host sampler] --> File[current.json]
    Collector --> File
```

Open WebUI and MCP share the default network. The collector, Grafana and Prometheus use the monitoring network. MCP joins both to query history and check service health. Only WebUI, Grafana and Prometheus publish ports, all on loopback.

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
