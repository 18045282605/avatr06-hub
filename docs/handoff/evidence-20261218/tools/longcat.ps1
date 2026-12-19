param(
  [Parameter(Mandatory=$true)][string]$Item,
  [int]$Seconds = 300,
  [string]$OutRoot = "C:\Users\Administrator\Doubao\chats\2026-12-18\new-chat-2\r4\s2-signals",
  [string]$Adb = "C:\AndroidDev\sdk\platform-tools\adb.exe"
)
# 长时间滚动采集：先在后台连续录 N 秒到 raw-full.txt，用户操作完后再切片成 25s raw.txt
$ErrorActionPreference = 'Stop'
$dir = Join-Path $OutRoot $Item
New-Item -ItemType Directory -Path $dir -Force | Out-Null
$raw = Join-Path $dir 'raw-full.txt'
$meta = Join-Path $dir 'capture-meta.txt'

& $Adb shell 'logcat -c' | Out-Null
$started = Get-Date
"item: $Item`nrequested_seconds: $Seconds`nhost_start: $($started.ToString('yyyy-MM-dd HH:mm:ss.fff'))" |
  Out-File -LiteralPath $meta -Encoding utf8
& $Adb shell "timeout $Seconds logcat -v threadtime" 2>&1 |
  Out-File -LiteralPath $raw -Encoding utf8
$ended = Get-Date
Add-Content -LiteralPath $meta -Value "host_end: $($ended.ToString('yyyy-MM-dd HH:mm:ss.fff'))" -Encoding utf8
Write-Host ("[longcat:{0}] done lines={1} -> {2}" -f $Item, (Get-Content -LiteralPath $raw).Count, $raw)