param(
  [Parameter(Mandatory=$true)][string]$Dir,
  [int]$WindowSeconds = 25,
  [string]$EndTime = ""
)
# 对 raw-full.txt 切出 WindowSeconds 秒窗口 → raw.txt，并按 mine-logcat 口径生成 summary/keys-vss/keys-vehicle-signal
$ErrorActionPreference = 'Stop'
$full = Join-Path $Dir 'raw-full.txt'
$raw  = Join-Path $Dir 'raw.txt'
$lines = @(Get-Content -LiteralPath $full -ErrorAction Stop)

# 解析每行时间（同一天 12-18）
$parsed = New-Object System.Collections.Generic.List[object]
foreach ($ln in $lines) {
  if ($ln -match '^(\d{2})-(\d{2})\s+(\d{2}):(\d{2}):(\d{2})\.(\d{3})\s') {
    $t = [datetime]::new(2026, [int]$Matches[1], [int]$Matches[2], [int]$Matches[3], [int]$Matches[4], [int]$Matches[5], [int]$Matches[6])
    $parsed.Add([pscustomobject]@{ T = $t; Line = $ln })
  }
}
if ($parsed.Count -eq 0) { throw "no timestamped lines in $full" }
$maxT = ($parsed | Measure-Object -Property T -Maximum).Maximum
$minT = ($parsed | Measure-Object -Property T -Minimum).Minimum
if ($EndTime -ne "") {
  $endT = [datetime]::ParseExact($EndTime, 'HH:mm:ss.fff', $null)
  if ($endT.Year -lt 2000) { $endT = [datetime]::new(2026,12,18,$endT.Hour,$endT.Minute,$endT.Second,$endT.Millisecond) }
} else {
  $endT = $maxT
}
$startT = $endT.AddSeconds(-$WindowSeconds)
$slice = @($parsed | Where-Object { $_.T -ge $startT -and $_.T -le $endT } | ForEach-Object { $_.Line })
$slice | Out-File -LiteralPath $raw -Encoding utf8

# ---- 以下与 mine-logcat.ps1 同口径 ----
$vssCounts = @{}
foreach ($ln in $slice) {
  foreach ($m in [regex]::Matches($ln, 'Vehicle\.[A-Za-z0-9_.]+')) {
    $k = $m.Value
    if ($vssCounts.ContainsKey($k)) { $vssCounts[$k]++ } else { $vssCounts[$k] = 1 }
  }
}
$vssCounts.GetEnumerator() | Sort-Object Value -Descending | ForEach-Object { "{0}`t{1}" -f $_.Value, $_.Key } |
  Out-File -LiteralPath (Join-Path $Dir 'keys-vss.txt') -Encoding utf8

$readLines = @{}
foreach ($ln in $slice) {
  if ($ln -match 'Read Value') {
    $key = $ln -replace '^\s*\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3}\s+\d+\s+\d+\s+[A-Z]\s+', ''
    $key = $key -replace ',\s*cnt:\d+', ''
    if ($readLines.ContainsKey($key)) { $readLines[$key]++ } else { $readLines[$key] = 1 }
  }
}
$readLines.GetEnumerator() | Sort-Object Value -Descending | ForEach-Object { "{0}`t{1}" -f $_.Value, $_.Key } |
  Out-File -LiteralPath (Join-Path $Dir 'keys-vehicle-signal.txt') -Encoding utf8

$tags = @{}
foreach ($ln in $slice) {
  if ($ln -match '^\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3}\s+\d+\s+\d+\s+[A-Z]\s+(.+?)\s*:') {
    $t = $Matches[1].Trim()
    if ($tags.ContainsKey($t)) { $tags[$t]++ } else { $tags[$t] = 1 }
  }
}
$topVss = ($vssCounts.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 15 | ForEach-Object { "  {0}  {1}" -f $_.Value, $_.Key }) -join "`r`n"
$topTag = ($tags.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 10 | ForEach-Object { "  {0}  {1}" -f $_.Value, $_.Key }) -join "`r`n"
$firstTs = ($slice | Select-Object -First 1)
$lastTs  = ($slice | Select-Object -Last 1)
$metaFile = Join-Path $Dir 'capture-meta.txt'
$metaTxt = if (Test-Path $metaFile) { (Get-Content -LiteralPath $metaFile -Raw) } else { '' }
$itemName = Split-Path $Dir -Leaf
$fullRange = "$($minT.ToString('HH:mm:ss.fff')) -> $($maxT.ToString('HH:mm:ss.fff'))"
@"
item: $itemName
window_s: $WindowSeconds
window_start: $($startT.ToString('yyyy-MM-dd HH:mm:ss.fff'))
window_end:   $($endT.ToString('yyyy-MM-dd HH:mm:ss.fff'))
full_capture_range: $fullRange
full_raw_lines: $($lines.Count)
raw_lines: $($slice.Count)
read_value_lines: $(($slice | Where-Object { $_ -match 'Read Value' }).Count)
unique_vss_keys: $($vssCounts.Count)
unique_read_value_shapes: $($readLines.Count)
first_line: $firstTs
last_line: $lastTs
--- capture-meta ---
$($metaTxt.Trim())

[top VSS keys by count]
$topVss

[top log tags]
$topTag
"@ | Out-File -LiteralPath (Join-Path $Dir 'summary.txt') -Encoding utf8
Write-Host ("[slice:{0}] {1}..{2} lines={3} vss={4} read={5}" -f $itemName, $startT.ToString('HH:mm:ss.fff'), $endT.ToString('HH:mm:ss.fff'), $slice.Count, $vssCounts.Count, $readLines.Count)