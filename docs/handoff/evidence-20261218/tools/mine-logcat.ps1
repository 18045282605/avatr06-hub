param(
  [Parameter(Mandatory=$true)][string]$Item,
  [int]$Seconds = 25,
  [string]$OutRoot = "C:\Users\Administrator\Doubao\chats\2026-12-18\new-chat-2\r4\s2-signals",
  [string]$Adb = "C:\AndroidDev\sdk\platform-tools\adb.exe"
)
# mine-logcat 等效实现（原 mine-logcat.sh 不在本机；本机无 bash）
# 用法: .\mine-logcat.ps1 -Item 01-turn -Seconds 25
$ErrorActionPreference = 'Stop'
$dir = Join-Path $OutRoot $Item
New-Item -ItemType Directory -Path $dir -Force | Out-Null
$raw = Join-Path $dir 'raw.txt'

& $Adb shell 'logcat -c' | Out-Null
$started = Get-Date
& $Adb shell "timeout $Seconds logcat -v threadtime" 2>&1 | Out-File -LiteralPath $raw -Encoding utf8
$ended = Get-Date

$lines = @(Get-Content -LiteralPath $raw -ErrorAction SilentlyContinue)

# 1) 所有 Vehicle.* 键（VSS 风格）及其出现次数
$vssCounts = @{}
foreach ($ln in $lines) {
  foreach ($m in [regex]::Matches($ln, 'Vehicle\.[A-Za-z0-9_.]+')) {
    $k = $m.Value
    if ($vssCounts.ContainsKey($k)) { $vssCounts[$k]++ } else { $vssCounts[$k] = 1 }
  }
}
$vssCounts.GetEnumerator() | Sort-Object Value -Descending | ForEach-Object { "{0}`t{1}" -f $_.Value, $_.Key } |
  Out-File -LiteralPath (Join-Path $dir 'keys-vss.txt') -Encoding utf8

# 2) vehicle-signal: 带 'Read Value' 的原始线条目（去重后按次数 + 最后取值）
$readLines = @{}
foreach ($ln in $lines) {
  if ($ln -match 'Read Value') {
    $key = $ln -replace '^\s*\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3}\s+\d+\s+\d+\s+[A-Z]\s+', ''
    $key = $key -replace ',\s*cnt:\d+', ''
    if ($readLines.ContainsKey($key)) { $readLines[$key]++ } else { $readLines[$key] = 1 }
  }
}
$readLines.GetEnumerator() | Sort-Object Value -Descending | ForEach-Object { "{0}`t{1}" -f $_.Value, $_.Key } |
  Out-File -LiteralPath (Join-Path $dir 'keys-vehicle-signal.txt') -Encoding utf8

# 3) summary
$tags = @{}
foreach ($ln in $lines) {
  if ($ln -match '^\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3}\s+\d+\s+\d+\s+[A-Z]\s+(.+?)\s*:') {
    $t = $Matches[1].Trim()
    if ($tags.ContainsKey($t)) { $tags[$t]++ } else { $tags[$t] = 1 }
  }
}
$topVss = ($vssCounts.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 15 | ForEach-Object { "  {0}  {1}" -f $_.Value, $_.Key }) -join "`r`n"
$topTag = ($tags.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 10 | ForEach-Object { "  {0}  {1}" -f $_.Value, $_.Key }) -join "`r`n"
$firstTs = ($lines | Select-Object -First 1)
$lastTs  = ($lines | Select-Object -Last 1)
@"
item: $Item
duration_s: $Seconds
host_start: $($started.ToString('yyyy-MM-dd HH:mm:ss.fff'))
host_end:   $($ended.ToString('yyyy-MM-dd HH:mm:ss.000'))
raw_lines: $($lines.Count)
read_value_lines: $(($lines | Where-Object { $_ -match 'Read Value' }).Count)
unique_vss_keys: $($vssCounts.Count)
unique_read_value_shapes: $($readLines.Count)
first_line: $firstTs
last_line: $lastTs

[top VSS keys by count]
$topVss

[top log tags]
$topTag
"@ | Out-File -LiteralPath (Join-Path $dir 'summary.txt') -Encoding utf8

Write-Host ("[{0}] lines={1} vss={2} read={3} -> {4}" -f $Item, $lines.Count, $vssCounts.Count, $readLines.Count, $dir)