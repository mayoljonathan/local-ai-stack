param([ValidateSet("HARDWARE_MCP_URL","OLLAMA_HOST_URL")][string]$Name)
$value = [Environment]::GetEnvironmentVariable($Name)
if (!$value) {
    $value = docker compose --project-directory "$PSScriptRoot/.." config --environment |
        Where-Object { $_.StartsWith("$Name=") } | ForEach-Object { $_.Substring($Name.Length+1) }
}
if (!$value) { throw "Set $Name in .env" }
$value
