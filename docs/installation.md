# Installation

## Shared requirements

Use Docker with Compose supporting `include`, Linux containers and a running Ollama installation on the host. Choose a model in Ollama. No model download is required for the MCP health test. Check `docker compose version` if Compose rejects the configuration.

On a fresh clone, copy `.env.example` to `.env` once. Replace `WEBUI_SECRET_KEY` and `GRAFANA_PASSWORD` with different random secrets before startup. Keep the WebUI key with your backup. The Grafana password initializes the admin account on a new volume.

## Windows

Use Windows PowerShell 5.1 with Docker Desktop running. From the repository root, run `.\scripts\Start.ps1`. This starts Compose and the hidden Windows sampler. Restart it after login if needed. Repeated starts use the sampler lock to prevent duplicate writers. The sampler queries Windows CIM and optionally NVIDIA GPU 0.

## macOS and Linux

Install Python 3 with venv support. Run these commands on the host. Sampling inside Docker Desktop would measure its virtual machine.

```sh
mkdir -p data/monitoring data/open-webui
python3 -m venv .venv
.venv/bin/python -m pip install -r monitoring/samplers/unix/requirements.txt
```

For Docker Desktop, use the default Compose file. For native Linux Docker Engine, set the following variable in each shell before running Compose so containers can resolve the host gateway.

```sh
export COMPOSE_FILE=compose.yaml:compose.linux.yaml
```

Verify that Ollama accepts connections from the Docker bridge. A host gateway mapping alone cannot reach a service bound solely to host loopback. Use a host endpoint reachable from Docker and keep access limited to the intended local clients. Set `OLLAMA_BASE_URL` accordingly.

```sh
docker compose config --quiet
docker compose up -d --build
.venv/bin/python monitoring/samplers/unix/sample.py
```

Keep the sampler in the foreground. Use another terminal for status and tests. The example assumes the default internal MCP address.

```sh
docker compose ps
docker compose exec -T open-webui python - http://hardware-mcp:18100/mcp < tests/test_hardware_mcp.py
```

Stop the sampler with Ctrl+C, then run `docker compose stop`. GPU panels may be empty without full NVIDIA telemetry. On Apple Silicon, Ollama runs natively and the sampler reports system memory. Model allocation reported by Ollama is distinct from dedicated GPU capacity.

## Platform checks

For each new host, confirm all five containers start, the Grafana sampler panel shows 1, the integration test passes and a chat survives a restart. On Linux check Docker-to-host connectivity. On Apple Silicon check image architecture support and Ollama inference before relying on the setup. The Windows deployment and a Linux container sampler test have been exercised. Native macOS and Linux deployments still need verification.
