$ErrorActionPreference = "Stop"

$base = & "$PSScriptRoot/../scripts/Get-ServiceUrl.ps1" OLLAMA_HOST_URL
$url = $base.TrimEnd('/') + '/api/chat'

$messages = @(
    @{
        role = "user"
        content = "Use get_gpu_status to check my current GPU temperature, utilization and remaining VRAM."
    }
)

$tools = @(
    @{
        type = "function"
        function = @{
            name = "get_gpu_status"
            description = "Get live NVIDIA GPU hardware statistics."
            parameters = @{
                type = "object"
                properties = @{}
                required = @()
            }
        }
    }
)

$payload = @{
    model = "qwen3.5:4b"
    messages = $messages
    tools = $tools
    stream = $false
    think = $false
    options = @{
        temperature = 0
        num_ctx = 16384
    }
}

Write-Host "Requesting tool call..." -ForegroundColor Cyan

$result = Invoke-RestMethod `
    -Uri $url `
    -Method Post `
    -ContentType "application/json" `
    -Body ($payload | ConvertTo-Json -Depth 12)

if (-not $result.message.tool_calls) {
    Write-Host "No tool was requested." -ForegroundColor Yellow
    $result.message.content
    return
}

$messages += $result.message

foreach ($call in $result.message.tool_calls) {

    $name = $call.function.name

    Write-Host "Tool requested: $name" -ForegroundColor Green

    if ($name -ne "get_gpu_status") {
        throw "Unknown tool: $name"
    }

    $gpu = nvidia-smi -i 0 `
        --query-gpu=name,temperature.gpu,utilization.gpu,memory.used,memory.free,memory.total,power.draw `
        --format=csv,noheader,nounits

    if ($LASTEXITCODE -ne 0) {
        throw "Failed to read GPU statistics."
    }

    $values = $gpu -split ",\s*"

    $stats = @{
        gpu = $values[0]
        temperature_c = $values[1]
        utilization_percent = $values[2]
        vram_used_mib = $values[3]
        vram_free_mib = $values[4]
        vram_total_mib = $values[5]
        power_watts = $values[6]
    }

    $toolResult = $stats | ConvertTo-Json -Compress

    Write-Host "Tool result:" -ForegroundColor Cyan
    Write-Host $toolResult

    $messages += @{
        role = "tool"
        tool_name = $name
        content = $toolResult
    }
}

$payload.messages = $messages
$payload.Remove("tools")

$final = Invoke-RestMethod `
    -Uri $url `
    -Method Post `
    -ContentType "application/json" `
    -Body ($payload | ConvertTo-Json -Depth 12)

Write-Host "`nQwen response:" -ForegroundColor Green
$final.message.content
