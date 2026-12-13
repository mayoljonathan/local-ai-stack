$ErrorActionPreference = "Stop"
$dataDir = (Resolve-Path "$PSScriptRoot/../../../data/monitoring").Path
# Only one writer can own this file, even after repeated launches.
try { $lock = [IO.File]::Open("$dataDir\sampler.lock",'OpenOrCreate','ReadWrite','None') }
catch [IO.IOException] { return }
try {
    $fields = 'gpu_pct','used_mib','total_mib','temp','watts'
    $tmp = "$dataDir\pending.json"
    $dest = "$dataDir\current.json"
    while (!(Test-Path $dataDir/sampler.stop)) {
        $data = @{ts=[DateTimeOffset]::UtcNow.ToUnixTimeSeconds(); sampler_pid=$PID}
        $issues = @()
        try {
            if (Get-Command nvidia-smi.exe -ErrorAction SilentlyContinue) {
                $row = nvidia-smi.exe -i 0 '--query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw' '--format=csv,noheader,nounits'
                if ($LASTEXITCODE -ne 0) {throw 'nvidia-smi failed'}
                $values = $row -split ','
                for ($i=0; $i -lt $fields.Count; $i++) {
                    $v = $values[$i].Trim()
                    if ($v -match '^[0-9.]+$') { $data[$fields[$i]] = $v }
                }
            }
        } catch { $issues += $_.Exception.Message }
        try {
            $os = Get-CimInstance Win32_OperatingSystem
            $data.ram_pct = 100*(1-$os.FreePhysicalMemory/$os.TotalVisibleMemorySize)
            $data.cpu_pct = (Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Filter "Name='_Total'").PercentProcessorTime
            $data.uptime_seconds = [math]::Floor(((Get-Date) - $os.LastBootUpTime).TotalSeconds)
            $data.ram_total_bytes = 1024L * $os.TotalVisibleMemorySize
            $data.ram_free_bytes = 1024L * $os.FreePhysicalMemory
            foreach ($disk in Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3') {
                if ($disk.DeviceID -match '^([A-Z]):$' -and $disk.Size) {
                    $letter = $Matches[1].ToLowerInvariant()
                    $data["disk_${letter}_total_bytes"] = $disk.Size
                    $data["disk_${letter}_free_bytes"] = $disk.FreeSpace
                }
            }
        } catch { $issues += $_.Exception.Message }
        try {
            $data | ConvertTo-Json -Compress | Set-Content -LiteralPath $tmp -Encoding ASCII
            if ([IO.File]::Exists($dest)) { [IO.File]::Replace($tmp,$dest,"$dataDir\previous.json") }
            else { [IO.File]::Move($tmp,$dest) }
        } catch { $issues += $_.Exception.Message }
        if ($issues.Count) { $issues | Set-Content $dataDir/sampler-error.log }
        else { Remove-Item $dataDir/sampler-error.log -ErrorAction SilentlyContinue }
        for ($j=0; $j -lt 10 -and !(Test-Path $dataDir/sampler.stop); $j++) {Start-Sleep -Milliseconds 500}
    }
} finally { $lock.Dispose() }
