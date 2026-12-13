$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath "$PSScriptRoot/.."
try {
    if (!(Test-Path .env)) { throw 'Copy .env.example to .env and set both secrets first.' }
    if (Select-String -Quiet -Path .env -SimpleMatch 'replace-with-a-long-random-string') {
        throw 'Replace both example secrets in .env before starting.'
    }
    New-Item -ItemType Directory -Force data/monitoring | Out-Null
    docker compose up -d
    if ($LASTEXITCODE) { throw 'Compose startup failed. Check Docker Desktop and .env.' }

    Remove-Item ./data/monitoring/sampler.stop -ErrorAction SilentlyContinue
    $worker = (Resolve-Path ./monitoring/samplers/windows/Sample.ps1).Path
    $child = Start-Process powershell.exe -WindowStyle Hidden -PassThru -ArgumentList (
        '-NoProfile -NonInteractive -File "' + $worker + '"'
    )
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Milliseconds 500
        if ($child.HasExited) { break }
        try {
            $sample = Get-Content ./data/monitoring/current.json -Raw | ConvertFrom-Json
            if ($sample.sampler_pid -eq $child.Id) { break }
        } catch {}
    }
    & "$PSScriptRoot\Status.ps1"
} finally { Pop-Location }
