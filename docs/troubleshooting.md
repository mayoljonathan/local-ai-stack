# Troubleshooting

- **Local access works but remote access fails.** Follow the [Tailscale checks](tailscale.md#troubleshooting) on the host and the remote device.
- **WebUI is starting.** Check `docker compose ps` and wait for the health check before testing. Use `docker compose logs --tail 50 open-webui` if startup stalls.
- **Chats appear missing.** Stop the stack and verify the mount points to the original `data/open-webui/` directory and that the original secret is present. Avoid initializing another instance against the same database.
- **No hardware data.** Check `data/monitoring/current.json`, then [Prometheus targets](http://localhost:18002/targets). On Windows check `.\scripts\Status.ps1` and `data/monitoring/sampler-error.log`. On Unix check the sampler terminal. Allow two scrape intervals after startup.
- **GPU readings unavailable.** Run `nvidia-smi` on the host if applicable. Incomplete power or temperature readings can prevent a full GPU report. Use `get_system_stats` for CPU and RAM.
- **Ollama disconnected.** Verify the host service and the container endpoint in `.env`. On native Linux confirm the override in [installation](installation.md#macos-and-linux) is active.
- **A volume is missing.** Compare `docker volume ls` with the two volume overrides in `.env`. Restoring the original volumes preserves history and account settings.
- **Unexpected model test result.** The optional Windows `tests/test-tool.ps1` sends a real request to the locally installed `qwen3.5:4b` model and requires NVIDIA tools. The MCP integration test works without a loaded model.
