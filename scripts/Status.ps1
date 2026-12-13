$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath "$PSScriptRoot/.."
try {
    $running = $false
    if (Test-Path ./data/monitoring/sampler.lock) {
        try {
            $probe = [IO.File]::Open("$PSScriptRoot\..\data\monitoring\sampler.lock",'Open','ReadWrite','None')
            $probe.Dispose()
        } catch [IO.IOException] { $running = $true }
    }
    if (!$running) { Write-Warning 'Sampler stopped. Run Start.ps1 to start it.' }
    else {
        try {
            $s = Get-Content ./data/monitoring/current.json -Raw | ConvertFrom-Json
            $age = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() - $s.ts
            Write-Host "Sampler running. Last sample $age seconds ago. CPU $($s.cpu_pct)%."
            if ($age -gt 25) {Write-Warning 'Stale readings.'}
        } catch {Write-Warning 'Waiting for a valid hardware sample.'}
        if (Test-Path ./data/monitoring/sampler-error.log) {Get-Content ./data/monitoring/sampler-error.log}
    }
    docker compose ps -a
    if ($LASTEXITCODE) {Write-Warning 'Check Docker Desktop.'}
} finally {Pop-Location}
