param([switch]$Gpu)
$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath "$PSScriptRoot/.."
try {
    $endpoint = & "$PSScriptRoot/../scripts/Get-ServiceUrl.ps1" HARDWARE_MCP_URL
    $options = @()
    if ($Gpu) { $options += '--gpu' }
    Get-Content "$PSScriptRoot/test_hardware_mcp.py" -Raw |
        docker compose exec -T open-webui python - $endpoint @options
    if ($LASTEXITCODE) { throw 'Hardware MCP test failed' }
} finally { Pop-Location }
