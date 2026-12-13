# Private remote access with Tailscale

Use [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve) on the computer running Docker to reach Open WebUI and Grafana from a phone, tablet or laptop. The client connects over HTTPS through your private Tailscale network (tailnet). Serve forwards the request to the local HTTP port.

See the [access diagram](architecture.md#local-and-remote-access) for the path from a remote browser to each container.

## Connect to an existing installation

On the host, run this in PowerShell or a terminal.

```sh
tailscale serve status
```

If both routes below are already listed as **tailnet only**, skip setup. Connect the remote device to the same tailnet, open the exact HTTPS URL from the command output and sign in to the application. For Grafana, append `/d/monitor/monitor` to open the dashboard directly.

| Application | Example remote URL                                       | Forwarded to on the host |
| ----------- | -------------------------------------------------------- | ------------------------ |
| Open WebUI  | `https://ai-host.example.ts.net:18000/`                  | `http://127.0.0.1:18000` |
| Grafana     | `https://ai-host.example.ts.net:18001/d/monitor/monitor` | `http://127.0.0.1:18001` |

Replace `ai-host.example.ts.net` with the full DNS name from Serve. Keep the port number. On a phone, `localhost` refers to the phone itself.

## Set up a new host

1. [Start the stack](installation.md) and finish creating the application accounts locally. On the host, open [WebUI](http://127.0.0.1:18000) and [Grafana](http://127.0.0.1:18001). Check that each application requires sign-in.
2. [Install Tailscale](https://tailscale.com/download) on the host and remote device. Sign both into the same tailnet. On Windows use PowerShell, on macOS use Terminal with the Tailscale CLI available, and on Linux use a shell on the host. Run `tailscale status` to check connectivity.
3. Review the [tailnet access policy](https://login.tailscale.com/admin/acls). Only intended users and devices should have TCP access to this host on port `18000`. Restrict `18001` to dashboard users. Review any broad existing rules, since adding a narrower grant does not revoke wider access.
4. Check [MagicDNS and HTTPS certificates](https://tailscale.com/docs/how-to/set-up-https-certificates). Certificate issuance puts the machine's full DNS name in public certificate transparency logs. Choose a machine name that contains no sensitive information before enabling HTTPS.
5. Run `tailscale serve status` first. If another application already uses either port, resolve the conflict before proceeding. Run only the commands for the missing routes you want. Follow any HTTPS approval link printed by Tailscale.

For Open WebUI, run the following on the host.

```sh
tailscale serve --bg --https=18000 http://127.0.0.1:18000
```

For optional dashboard access, add Grafana separately.

```sh
tailscale serve --bg --https=18001 http://127.0.0.1:18001
```

The `--bg` option keeps Serve running after the terminal closes. The host must stay awake with Docker, the underlying services and Tailscale running. Compose and the stack scripts manage the applications independently of Serve.

Keep the existing `127.0.0.1` bindings in Compose. No router port forwarding or changes to `.env` are needed. Leave Prometheus, Ollama, the collector and hardware MCP out of Serve. WebUI reaches MCP over Docker's network. Avoid Tailscale Funnel for this setup because it allows public internet access.

## Verify access

1. Run `tailscale serve status` on the host. Check that each intended HTTPS listener says **tailnet only** and points to the matching loopback port.
2. On an authorized phone, switch off Wi-Fi and connect Tailscale over mobile data. Open the WebUI URL and send a short chat to verify streaming.
3. If enabled, open the Grafana URL and check that the Monitor dashboard shows recent samples. Keep the host sampler running for live metrics.

## Troubleshooting

| Symptom                                        | What to check                                                                                                                                                                                                                                     |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The shell cannot find `tailscale`              | Reopen the terminal after installation. On Windows, try `& "C:\Program Files\Tailscale\tailscale.exe" serve status`. On macOS, enable the CLI in the app or use `/Applications/Tailscale.app/Contents/MacOS/Tailscale serve status`.              |
| The browser reports a certificate or DNS error | Use the full HTTPS hostname printed by Serve. Check MagicDNS, HTTPS approval and the client’s Tailscale DNS settings.                                                                                                                             |
| The connection times out                       | Check that the host is awake, both devices are connected and the policy permits the requested TCP port. On another computer, run `tailscale ping ai-host` using the actual host name. A successful ping alone does not verify application access. |
| Serve returns a proxy error                    | Open the local HTTP URL on the host and run `docker compose ps` from the repository root. Compare the port with `tailscale serve status`.                                                                                                         |
| The dashboard opens but has no recent data     | Follow the [hardware sampling checks](troubleshooting.md).                                                                                                                                                                                        |

## Remove remote access

Run only the line for the route you want to remove. These commands leave the local applications running.

```sh
tailscale serve --bg --https=18001 off
tailscale serve --bg --https=18000 off
```

Confirm the selected route is gone with `tailscale serve status`. Avoid `tailscale serve reset` on a shared host because it clears unrelated Serve routes too. See the [Serve CLI reference](https://tailscale.com/docs/reference/tailscale-cli/serve) for more options.
