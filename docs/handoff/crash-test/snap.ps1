param([string]$Out, [int]$Seconds = 0)
$end = (Get-Date).AddSeconds($Seconds)
do {
  $t = Get-Date -Format 'HH:mm:ss.f'
  $rows = Get-CimInstance Win32_Process | Where-Object { $_.CreationDate } | ForEach-Object {
    [pscustomobject]@{ pid=$_.ProcessId; ppid=$_.ParentProcessId; at=([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds(); name=$_.Name; cmd=[string]$_.CommandLine }
  }
  Add-Content -Encoding utf8 -Path $Out -Value (([pscustomobject]@{ t=$t; p=@($rows) }) | ConvertTo-Json -Compress -Depth 4)
} while ((Get-Date) -lt $end)
