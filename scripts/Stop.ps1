$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath "$PSScriptRoot/.."
try {
    New-Item -ItemType Directory -Force data/monitoring | Out-Null
    Set-Content ./data/monitoring/sampler.stop 'stop' -Encoding ASCII
    $stopped = $false
    for ($i=0; $i -lt 30; $i++) {
        try {
            $probe = [IO.File]::Open("$PSScriptRoot\..\data\monitoring\sampler.lock",'OpenOrCreate','ReadWrite','None')
            $probe.Dispose()
            $stopped = $true
            break
        } catch [IO.IOException] {Start-Sleep -Milliseconds 500}
    }
    if (!$stopped) {Write-Warning 'Sampler still busy. Stop requested. Check Status.ps1 later.'}
    else {Write-Host 'Hardware sampler stopped.'}
    docker compose stop
    if ($LASTEXITCODE) {throw 'Could not confirm container shutdown. Check Docker Desktop.'}
} finally {Pop-Location}
