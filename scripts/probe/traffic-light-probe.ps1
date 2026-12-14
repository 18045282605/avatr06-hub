#requires -Version 5.1
<#
红绿灯探针 · Windows PowerShell + adb
配套条目：content/entries/hmi/hmi-traffic-light-render.md §7
不改包：Frida 动态代理 + 反射取字段；无 Frida 时退到 logcat / SDK 探针。

用法：
  powershell -ExecutionPolicy Bypass -File scripts\probe\traffic-light-probe.ps1 -Phase preflight
  powershell -ExecutionPolicy Bypass -File scripts\probe\traffic-light-probe.ps1 -Phase tag -Seconds 60
  powershell -ExecutionPolicy Bypass -File scripts\probe\traffic-light-probe.ps1 -Phase presence -Segment guide -Seconds 120
  powershell -ExecutionPolicy Bypass -File scripts\probe\traffic-light-probe.ps1 -Phase presence -Segment background -Seconds 90
  powershell -ExecutionPolicy Bypass -File scripts\probe\traffic-light-probe.ps1 -Phase fields -Transport frida -Seconds 40 -SpeedKmh 40
  powershell -ExecutionPolicy Bypass -File scripts\probe\traffic-light-probe.ps1 -Phase judge
#>
[CmdletBinding()]
param(
  [ValidateSet('preflight', 'tag', 'presence', 'fields', 'judge')]
  [string]$Phase = 'preflight',

  [string]$Serial = '',
  [string]$Package = 'com.baidu.naviauto',

  [int]$Seconds = 120,

  [ValidateSet('guide', 'cruise', 'background')]
  [string]$Segment = 'guide',

  [ValidateSet('auto', 'frida', 'logcat')]
  [string]$Transport = 'auto',

  [string]$Tag = '',
  [string[]]$Events = @(),
  [string]$OutDir = '',

  [double]$SpeedKmh = 0,
  [double]$RefLat = 0,
  [double]$RefLon = 0,

  [ValidateSet('yes', 'no', 'unknown')]
  [string]$NativeUiStillUpdating = 'unknown'
)

$ErrorActionPreference = 'Stop'

if (-not $OutDir) { $OutDir = Join-Path $PSScriptRoot 'out' }
if (-not (Test-Path $OutDir)) { New-Item -ItemType Directory -Force -Path $OutDir | Out-Null }
$script:FridaJs = Join-Path $PSScriptRoot 'traffic-light-probe.js'

function Write-Step([string]$Text) { Write-Host "==> $Text" -ForegroundColor Cyan }
function Write-Warn([string]$Text) { Write-Host "[!] $Text" -ForegroundColor Yellow }
function Write-Ok([string]$Text) { Write-Host "[+] $Text" -ForegroundColor Green }

function Invoke-Adb {
  param([Parameter(ValueFromRemainingArguments = $true)][string[]]$AdbArgs)
  $prefix = @()
  if ($Serial) { $prefix = @('-s', $Serial) }
  $out = & adb @prefix @AdbArgs 2>&1
  return (($out | Out-String).Trim())
}

function Assert-Adb {
  $cmd = Get-Command adb -ErrorAction SilentlyContinue
  if (-not $cmd) { throw 'adb 不在 PATH。先装 platform-tools 并确认 adb version 可跑。' }
  $state = Invoke-Adb get-state
  if ($state -notmatch 'device') { throw "adb 状态不是 device：$state" }
}

function Get-AppPid {
  $ps = Invoke-Adb shell "ps -A"
  if ($ps -match 'unknown option|Unknown option') { $ps = Invoke-Adb shell "ps" }
  $line = ($ps -split "`r?`n" | Select-String -Pattern "\s$([regex]::Escape($Package))\s*$" | Select-Object -First 1)
  if ($line) {
    $m = [regex]::Match($line.ToString(), '^\S+\s+(\d+)\s+')
    if ($m.Success) { return $m.Groups[1].Value }
  }
  $text = Invoke-Adb shell pidof $Package
  if ($text -match '^\d+') { return ($text -split '\s+')[0] }
  return $null
}

function Get-FridaCommand {
  return (Get-Command frida -ErrorAction SilentlyContinue)
}

function Test-FridaServer {
  $hit = Invoke-Adb shell "ls /data/local/tmp/frida-server 2>/dev/null"
  if ($hit -match 'frida-server') { return $true }
  $hit2 = Invoke-Adb shell "command -v frida-server 2>/dev/null"
  return ($hit2 -match 'frida-server')
}

function Start-AdbCapture {
  param([string]$Path, [string]$LogTag, [int]$Duration)
  if (Test-Path $Path) { Remove-Item -Force $Path }
  $adbArgs = @()
  if ($Serial) { $adbArgs += @('-s', $Serial) }
  $adbArgs += @('logcat', '-v', 'threadtime')
  if ($LogTag) { $adbArgs += @('-s', $LogTag) }
  $errPath = "$Path.err.txt"
  $adbExe = (Get-Command adb).Source
  $proc = Start-Process -FilePath $adbExe -ArgumentList $adbArgs -RedirectStandardOutput $Path -RedirectStandardError $errPath -NoNewWindow -PassThru
  Start-Sleep -Seconds $Duration
  if (-not $proc.HasExited) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Milliseconds 300
  return $Path
}

function Start-FridaCapture {
  param([string]$Path, [int]$Duration)
  $frida = Get-FridaCommand
  if (-not $frida) { throw 'NEED_FRIDA：本机没有 frida CLI。装 frida-tools，或改用 -Transport logcat（只能做回调旁证）。' }
  if (-not (Test-Path $script:FridaJs)) { throw "缺少 Frida 脚本：$script:FridaJs" }
  $appPid = Get-AppPid
  if (-not $appPid) { throw "NEED_PID：$Package 没在跑。先手动打开百度导航并进入导航/巡航态。" }
  if (Test-Path $Path) { Remove-Item -Force $Path }
  $fridaArgs = @('-U', '-p', "$appPid", '-l', ('"' + $script:FridaJs + '"'), '-o', ('"' + $Path + '"'))
  $errPath = "$Path.err.txt"
  $fridaExe = $frida.Source
  if (-not $fridaExe) { $fridaExe = 'frida' }
  $proc = Start-Process -FilePath $fridaExe -ArgumentList $fridaArgs -RedirectStandardOutput "$Path.stdout.txt" -RedirectStandardError $errPath -NoNewWindow -PassThru
  Start-Sleep -Seconds $Duration
  if (-not $proc.HasExited) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Milliseconds 500
  return $Path
}

function Convert-FridaLogToEvents {
  param([string]$Path, [string]$Mode)
  $target = Join-Path $OutDir ("events-" + $Mode + ".jsonl")
  if (Test-Path $target) { Remove-Item -Force $target }
  if (-not (Test-Path $Path)) {
    Write-Warn "没有抓到输出：$Path"
    return $target
  }
  $kept = 0
  foreach ($line in (Get-Content -Path $Path -Encoding UTF8)) {
    $idx = $line.IndexOf('PXPROBE|')
    if ($idx -ge 0) {
      $json = $line.Substring($idx + 8).Trim()
      try {
        $obj = $json | ConvertFrom-Json
        if (-not $obj.mode) { $obj | Add-Member -NotePropertyName mode -NotePropertyValue $Mode -Force }
        ($obj | ConvertTo-Json -Depth 12 -Compress) | Add-Content -Path $target -Encoding UTF8
        $kept++
      } catch {
        Write-Warn "丢弃一行非法 JSON：$json"
      }
    }
  }
  Write-Ok "事件写入 $target（$kept 条）"
  return $target
}

function Convert-LogcatToEvents {
  param([string]$Path, [string]$Mode)
  $target = Join-Path $OutDir ("events-" + $Mode + ".jsonl")
  if (Test-Path $target) { Remove-Item -Force $target }
  if (-not (Test-Path $Path)) { Write-Warn "没有抓到 logcat：$Path"; return $target }
  $pattern = 'TrafficLight|trafficLight|traffic_light|红绿灯|LIGHT_COLOR|onTrafficLight'
  $n = 0
  foreach ($line in (Get-Content -Path $Path -Encoding UTF8)) {
    if ($line -match $pattern) {
      $obj = [pscustomobject]@{ kind = 'log'; mode = $Mode; t = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); line = $line }
      ($obj | ConvertTo-Json -Compress) | Add-Content -Path $target -Encoding UTF8
      $n++
    }
  }
  Write-Ok "日志旁证写入 $target（$n 行）"
  return $target
}

# ---------------------------------------------------------------- preflight

function Invoke-Preflight {
  Assert-Adb
  Write-Step '设备'
  Invoke-Adb devices
  Write-Host ("Android: " + (Invoke-Adb shell getprop ro.build.version.release))
  Write-Host ("型号: " + (Invoke-Adb shell getprop ro.product.model))

  Write-Step '包与进程'
  $path = Invoke-Adb shell pm path $Package
  if (-not $path -or $path -match 'Error|Exception') { Write-Warn "$Package 未安装或 pm path 失败：$path" } else { Write-Ok $path }
  $appPid = Get-AppPid
  if ($appPid) { Write-Ok "pid = $appPid" } else { Write-Warn "$Package 没在跑" }

  Write-Step '权限面'
  $id = Invoke-Adb shell id
  Write-Host ("shell id: " + $id)
  $root = ($id -match 'uid=0')
  $dump = Invoke-Adb shell dumpsys package $Package
  $debuggable = ($dump | Select-String -Pattern 'debuggable=true' -Quiet)
  $hasFrida = [bool](Get-FridaCommand)
  $fridaServer = Test-FridaServer

  Write-Host ''
  Write-Host '能力判定' -ForegroundColor Cyan
  Write-Host ("  root          : " + $root)
  Write-Host ("  debuggable    : " + [bool]$debuggable)
  Write-Host ("  本机 frida CLI: " + $hasFrida)
  Write-Host ("  设备 frida    : " + $fridaServer)

  if ($hasFrida -and $appPid) {
    Write-Ok '可走 Frida 面（字段 + 回调 + 叠加都能定）。'
  } elseif ($debuggable) {
    Write-Warn '可走调试态（JDWP）：字段可 dump，叠加性需另挂代理，按 UNDETERMINED 处理。'
  } else {
    Write-Warn '只能走 logcat 面：回调存在性可旁证；字段值需官方 SDK 探针 App（与接入路线 A 同源）。'
  }
  Write-Host ''
  Write-Host ("输出目录：" + $OutDir)
}

# ---------------------------------------------------------------- tag

function Invoke-TagPhase {
  Assert-Adb
  Write-Step "抓 $Seconds s 全量 logcat，请现在跑一段导航（有灯路口）"
  $raw = Join-Path $OutDir 'logcat-tag.txt'
  Start-AdbCapture -Path $raw -LogTag '' -Duration $Seconds | Out-Null

  $rx = [regex]'^\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3}\s+\d+\s+\d+\s+[VDIWEF]\s+(\S+)\s*:'
  $counter = @{}
  foreach ($line in (Get-Content -Path $raw -Encoding UTF8)) {
    $m = $rx.Match($line)
    if ($m.Success) {
      $t = $m.Groups[1].Value
      if ($counter.ContainsKey($t)) { $counter[$t]++ } else { $counter[$t] = 1 }
    }
  }
  $rows = $counter.GetEnumerator() |
    Sort-Object -Property Value -Descending |
    Select-Object -First 30 |
    ForEach-Object { [pscustomobject]@{ Tag = $_.Key; Lines = $_.Value } }
  $text = $rows | Format-Table -AutoSize | Out-String
  Write-Host $text

  $hits = $rows | Where-Object { $_.Tag -match 'navi|baidu|mapauto|traffic|guide|light|drive' }
  if ($hits) {
    Write-Ok '候选 tag（写进下一条命令的 -Tag）：'
    $hits | ForEach-Object { Write-Host ("    -Tag " + $_.Tag) }
  } else {
    Write-Warn '没有命中关键词 tag。把上面 Top 30 里像导航的 tag 手动抄下来；抄不到就走 Frida 面。'
  }
  $rows | ConvertTo-Json -Depth 3 | Set-Content -Path (Join-Path $OutDir 'tags.json') -Encoding UTF8
}

# ---------------------------------------------------------------- presence / fields

function Invoke-PresencePhase {
  Assert-Adb
  $useFrida = $false
  if ($Transport -eq 'frida') { $useFrida = $true }
  elseif ($Transport -eq 'auto') {
    $useFrida = ([bool](Get-FridaCommand)) -and ([bool](Get-AppPid))
  }

  if ($Segment -eq 'background') {
    Write-Step '先把百度切到后台（不发 force-stop、不从最近任务划掉）'
    Invoke-Adb shell input keyevent KEYCODE_HOME | Out-Null
    Start-Sleep -Seconds 2
  }

  if ($Segment -eq 'guide') {
    $hint = '请确认：已设目的地、正在导航、前方有红绿灯路口。'
  } elseif ($Segment -eq 'cruise') {
    $hint = '请确认：已取消导航、处于巡航态（无目的地），同一段有灯的路。'
  } else {
    $hint = '请确认：百度已在后台，屏幕停在其他应用。'
  }

  if ($useFrida) {
    Write-Step "Frida 抓取 $Seconds s（$Segment）"
    Write-Host $hint -ForegroundColor White
    $cap = Join-Path $OutDir ("frida-" + $Segment + ".log")
    Start-FridaCapture -Path $cap -Duration $Seconds | Out-Null
    Convert-FridaLogToEvents -Path $cap -Mode $Segment | Out-Null
    $err = "$cap.err.txt"
    if ((Test-Path $err) -and ((Get-Item $err).Length -gt 0)) {
      Write-Warn ("frida stderr：" + (Get-Content $err -Raw))
    }
  } else {
    if (-not $Tag) {
      Write-Warn '没有 -Tag：将抓全量并按关键词过滤，只能做弱旁证。先用 -Phase tag 找 tag。'
    }
    Write-Step "logcat 抓取 $Seconds s（$Segment）"
    Write-Host $hint -ForegroundColor White
    $cap = Join-Path $OutDir ("logcat-" + $Segment + ".txt")
    Start-AdbCapture -Path $cap -LogTag $Tag -Duration $Seconds | Out-Null
    Convert-LogcatToEvents -Path $cap -Mode $Segment | Out-Null
  }

  if ($Segment -eq 'background') {
    Write-Step '把百度拉回前台'
    Invoke-Adb shell "monkey -p $Package -c android.intent.category.LAUNCHER 1" | Out-Null
  }
}

function Invoke-FieldsPhase {
  Assert-Adb
  if ($Transport -eq 'logcat') {
    Write-Warn 'NEED_SDK_PROBE：logcat 拿不到字段值。字段 dump 需要 Frida（root/可调试）或官方 SDK 探针 App。'
    exit 1
  }
  if (-not (Get-FridaCommand)) {
    Write-Warn 'NEED_FRIDA：本机没有 frida CLI。装 frida-tools 后重跑，或改用官方 SDK 探针 App。'
    exit 1
  }
  Write-Step "Frida 字段 dump $Seconds s"
  Write-Host '请保持稳定车速接近路口（建议 40 km/h，直路，5 包以上）。' -ForegroundColor White
  if ($SpeedKmh -le 0) { Write-Warn '没有 -SpeedKmh：U2 距离单位会判 UNDETERMINED。' }
  $cap = Join-Path $OutDir 'frida-fields.log'
  Start-FridaCapture -Path $cap -Duration $Seconds | Out-Null
  Convert-FridaLogToEvents -Path $cap -Mode 'fields' | Out-Null
}

# ---------------------------------------------------------------- judge

function Get-EventFiles {
  if ($Events -and @($Events).Count -gt 0) {
    $items = @()
    foreach ($entry in @($Events)) {
      $items += @(($entry -split ',') | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    }
    return $items
  }
  $found = Get-ChildItem -Path $OutDir -Filter 'events-*.jsonl' -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }
  return $found
}

function Get-Events {
  param([string[]]$Files)
  $all = @()
  foreach ($f in $Files) {
    if (-not (Test-Path $f)) { Write-Warn "事件文件不存在：$f"; continue }
    foreach ($line in (Get-Content -Path $f -Encoding UTF8)) {
      if (-not $line.Trim()) { continue }
      try { $all += ($line | ConvertFrom-Json) } catch { }
    }
  }
  return $all
}

function Get-LightRows {
  param($Ev)
  $rows = @()
  if ($null -eq $Ev.info -or $null -eq $Ev.info.lights) { return $rows }
  $lights = @($Ev.info.lights)
  foreach ($l in $lights) {
    $crosses = @()
    if ($null -ne $l.crosses) { $crosses = @($l.crosses) }
    foreach ($c in $crosses) {
      $dirs = @()
      if ($null -ne $c.dirs) { $dirs = @($c.dirs) }
      foreach ($d in $dirs) {
        $periods = @()
        if ($null -ne $d.periods) { $periods = @($d.periods) }
        if ($periods.Count -eq 0) {
          $rows += [pscustomobject]@{
            Mode = $Ev.mode; T = [double]$Ev.t; Wall = [double]$Ev.wallMs; Elapsed = [double]$Ev.elapsedMs
            CrossIndex = $c.index; IsCur = [bool]$c.isCurCross; Dir = $d.dir; Target = [bool]$d.target
            Dist = $d.dist; LightId = $d.id; Pos = $d.pos
            Type = $null; Sec = $null; End = $null; Show = $null
          }
          continue
        }
        foreach ($p in $periods) {
          $rows += [pscustomobject]@{
            Mode = $Ev.mode; T = [double]$Ev.t; Wall = [double]$Ev.wallMs; Elapsed = [double]$Ev.elapsedMs
            CrossIndex = $c.index; IsCur = [bool]$c.isCurCross; Dir = $d.dir; Target = [bool]$d.target
            Dist = $d.dist; LightId = $d.id; Pos = $d.pos
            Type = $p.type; Sec = $p.sec; End = $p.end; Show = [bool]$p.show
          }
        }
      }
    }
  }
  return $rows
}

function Get-Median {
  param([double[]]$Values)
  if ($null -eq $Values -or $Values.Count -eq 0) { return $null }
  $sorted = @($Values | Sort-Object)
  $n = $sorted.Count
  if (($n % 2) -eq 1) { return [double]$sorted[[int](($n - 1) / 2)] }
  return ([double]$sorted[$n / 2 - 1] + [double]$sorted[$n / 2]) / 2.0
}

function Get-DistanceM {
  param([double]$Lat1, [double]$Lon1, [double]$Lat2, [double]$Lon2)
  $r = 6371000.0
  $p1 = $Lat1 * [math]::PI / 180.0
  $p2 = $Lat2 * [math]::PI / 180.0
  $dp = ($Lat2 - $Lat1) * [math]::PI / 180.0
  $dl = ($Lon2 - $Lon1) * [math]::PI / 180.0
  $a = [math]::Sin($dp / 2) * [math]::Sin($dp / 2) + [math]::Cos($p1) * [math]::Cos($p2) * [math]::Sin($dl / 2) * [math]::Sin($dl / 2)
  return $r * 2 * [math]::Atan2([math]::Sqrt($a), [math]::Sqrt(1 - $a))
}

function Invoke-Judge {
  $files = Get-EventFiles
  if (-not $files -or @($files).Count -eq 0) { throw "没有事件文件。先跑 presence / fields，或 -Events 指定。" }
  $events = Get-Events -Files @($files)
  Write-Step ("读入 " + @($events).Count + " 条事件")

  $lightEvents = @($events | Where-Object { $_.kind -eq 'light' })
  $logEvents = @($events | Where-Object { $_.kind -eq 'log' })
  $rows = @()
  foreach ($e in $lightEvents) {
    $r = Get-LightRows -Ev $e
    if ($r) { $rows += $r }
  }

  $verdicts = @()

  # U1 巡航灯是否回调
  $cruiseLights = @($lightEvents | Where-Object { $_.mode -eq 'cruise' })
  $guideLights = @($lightEvents | Where-Object { $_.mode -eq 'guide' })
  if ($cruiseLights.Count -gt 0) {
    $verdicts += [pscustomobject]@{ Item = 'U1 巡航灯回调'; Verdict = 'PASS'; Evidence = "巡航段 light 事件 $($cruiseLights.Count) 条"; Action = '巡航灯走百度通道' }
  } elseif ($guideLights.Count -gt 0) {
    $verdicts += [pscustomobject]@{ Item = 'U1 巡航灯回调'; Verdict = 'FAIL'; Evidence = "导航段 $($guideLights.Count) 条，巡航段 0 条"; Action = '巡航走 com.mojoxing.light 或只做导航灯' }
  } elseif ($logEvents.Count -gt 0) {
    $verdicts += [pscustomobject]@{ Item = 'U1 巡航灯回调'; Verdict = 'UNDETERMINED'; Evidence = "只有 $($logEvents.Count) 行日志旁证，没有代理事件"; Action = '装 Frida 或 SDK 探针 App 复测' }
  } else {
    $verdicts += [pscustomobject]@{ Item = 'U1 巡航灯回调'; Verdict = 'UNDETERMINED'; Evidence = '没有抓到 light 事件'; Action = '先确认 tag/代理挂载' }
  }

  # U2 mRemainDist 单位
  $distRows = @($rows | Where-Object { $null -ne $_.Dist -and $null -ne $_.LightId } | Sort-Object -Property T)
  if ($SpeedKmh -le 0) {
    $verdicts += [pscustomobject]@{ Item = 'U2 mRemainDist 单位'; Verdict = 'UNDETERMINED'; Evidence = '未提供 -SpeedKmh'; Action = '稳速段重跑 fields 并带 -SpeedKmh' }
  } else {
    $v = $SpeedKmh / 3.6
    $ks = @()
    $byId = $distRows | Group-Object -Property LightId
    foreach ($g in $byId) {
      $items = @($g.Group | Sort-Object -Property T)
      for ($i = 1; $i -lt $items.Count; $i++) {
        $dt = ($items[$i].T - $items[$i - 1].T) / 1000.0
        if ($dt -le 0.2 -or $dt -gt 5) { continue }
        $dd = [double]$items[$i].Dist - [double]$items[$i - 1].Dist
        if ([math]::Abs($dd) -lt 1) { continue }
        $ks += [math]::Abs($dd / ($v * $dt))
      }
    }
    if ($ks.Count -lt 3) {
      $verdicts += [pscustomobject]@{ Item = 'U2 mRemainDist 单位'; Verdict = 'UNDETERMINED'; Evidence = "有效差值样本 $($ks.Count) 个（需 ≥3）"; Action = '同路口直路稳速重跑' }
    } else {
      $k = Get-Median -Values $ks
      $scales = @(1, 10, 100, 1000)
      $best = $scales | Sort-Object { [math]::Abs($k - $_) } | Select-Object -First 1
      $unit = switch ($best) { 1 { 'm' } 10 { 'dm' } 100 { 'cm' } 1000 { 'mm' } }
      $ok = ([math]::Abs($k - $best) / $best) -lt 0.25
      $verdicts += [pscustomobject]@{
        Item = 'U2 mRemainDist 单位'; Verdict = $(if ($ok) { 'PASS' } else { 'UNDETERMINED' })
        Evidence = ("k 中位数 = {0:N3}，最近档 {1}（{2}）" -f $k, $best, $unit)
        Action = $(if ($ok) { "distUnit=$unit" } else { 'k 不稳定：字段可能不是距离或采样不同步' })
      }
    }
  }

  # U3 mEndCountdownTime 基准
  $endRows = @($rows | Where-Object { $null -ne $_.End -and $null -ne $_.Sec -and $_.Sec -ge 0 })
  if ($endRows.Count -eq 0) {
    $verdicts += [pscustomobject]@{ Item = 'U3 倒计时基准'; Verdict = 'UNDETERMINED'; Evidence = '没有同时含 end 与 sec 的样本'; Action = 'Frida fields 面复测' }
  } else {
    $votes = @{}
    foreach ($r in $endRows) {
      $end = [double]$r.End; $sec = [double]$r.Sec; $wall = [double]$r.Wall; $el = [double]$r.Elapsed
      $key = $null
      if ([math]::Abs(($end - $wall) - $sec * 1000) -lt 2000) { $key = 'epoch-ms' }
      elseif ([math]::Abs((($end - $wall) / 1000) - $sec) -lt 2) { $key = 'epoch-s' }
      elseif ($end -lt 1e11 -and [math]::Abs($end - $sec * 1000) -lt 2000) { $key = 'relative-ms' }
      elseif ([math]::Abs($end - $sec) -lt 2) { $key = 'relative-s' }
      elseif ([math]::Abs(($end - $el) - $sec * 1000) -lt 2000) { $key = 'elapsed-ms' }
      if ($key) { if ($votes.ContainsKey($key)) { $votes[$key]++ } else { $votes[$key] = 1 } }
    }
    if ($votes.Count -eq 0) {
      $verdicts += [pscustomobject]@{ Item = 'U3 倒计时基准'; Verdict = 'UNDETERMINED'; Evidence = "$($endRows.Count) 个样本都不命中四种形态"; Action = '查字段是否未刷新' }
    } else {
      $top = $votes.GetEnumerator() | Sort-Object -Property Value -Descending | Select-Object -First 1
      $verdicts += [pscustomobject]@{ Item = 'U3 倒计时基准'; Verdict = 'PASS'; Evidence = ("$($top.Value)/$($endRows.Count) 命中 " + $top.Key); Action = ("endAtUnit=" + $top.Key + "；caps.endAt=true") }
    }
  }

  # U4 GeoPoint 坐标体系
  $posRows = @($rows | Where-Object { $null -ne $_.Pos })
  if ($posRows.Count -eq 0) {
    $verdicts += [pscustomobject]@{ Item = 'U4 GeoPoint'; Verdict = 'UNDETERMINED'; Evidence = '没有 pos 样本'; Action = '不阻塞上屏；有空再补' }
  } elseif ($RefLat -ne 0 -or $RefLon -ne 0) {
    $bestName = $null; $bestDist = [double]::MaxValue
    foreach ($name in @('gcjll', 'wgsll', 'bdll', 'bdmc')) {
      foreach ($r in $posRows) {
        $pt = $r.Pos.$name
        if ($null -eq $pt) { continue }
        $lat = $pt.lat; $lon = $pt.lon
        if ($null -eq $lat -or $null -eq $lon) { continue }
        $d = Get-DistanceM -Lat1 $RefLat -Lon1 $RefLon -Lat2 ([double]$lat) -Lon2 ([double]$lon)
        if ($d -lt $bestDist) { $bestDist = $d; $bestName = $name }
      }
    }
    if ($bestName -and $bestDist -lt 50) {
      $verdicts += [pscustomobject]@{ Item = 'U4 GeoPoint'; Verdict = 'PASS'; Evidence = ("$bestName 距参考点 {0:N1} m" -f $bestDist); Action = "坐标体系=$bestName" }
    } else {
      $verdicts += [pscustomobject]@{ Item = 'U4 GeoPoint'; Verdict = 'UNDETERMINED'; Evidence = ("最近 $bestName / {0:N1} m（>50 m）" -f $bestDist); Action = '参考点或坐标系需复核' }
    }
  } else {
    $types = @($posRows | ForEach-Object { $_.Pos.defaultType } | Where-Object { $null -ne $_ } | Sort-Object -Unique)
    $verdicts += [pscustomobject]@{ Item = 'U4 GeoPoint'; Verdict = 'UNDETERMINED'; Evidence = ("defaultType=" + ($types -join ',')); Action = '补 -RefLat/-RefLon 再判；不阻塞上屏' }
  }

  # U5 退后台持续性
  $bg = @($lightEvents | Where-Object { $_.mode -eq 'background' })
  if ($bg.Count -eq 0) {
    $verdicts += [pscustomobject]@{ Item = 'U5 后台持续'; Verdict = 'UNDETERMINED'; Evidence = '没有后台段事件'; Action = '跑 -Segment background' }
  } elseif ($guideLights.Count -eq 0) {
    $verdicts += [pscustomobject]@{ Item = 'U5 后台持续'; Verdict = 'UNDETERMINED'; Evidence = "后台 $($bg.Count) 条，缺前台基线"; Action = '补 guide 段' }
  } else {
    $times = @($bg | ForEach-Object { [double]$_.t } | Sort-Object)
    $maxGap = 0.0
    for ($i = 1; $i -lt $times.Count; $i++) {
      $gap = ($times[$i] - $times[$i - 1]) / 1000.0
      if ($gap -gt $maxGap) { $maxGap = $gap }
    }
    $ratio = $bg.Count / [math]::Max($guideLights.Count, 1)
    $v5 = 'UNDETERMINED'; $note = ''
    if ($ratio -ge 0.5 -and $maxGap -le 3) { $v5 = 'PASS'; $note = '可后台' }
    elseif ($ratio -le 0.05 -or $maxGap -gt 10) { $v5 = 'FAIL'; $note = '百度必须保持前台可见' }
    else { $note = 'PARTIAL：按最坏情况设计' }
    $verdicts += [pscustomobject]@{ Item = 'U5 后台持续'; Verdict = $v5; Evidence = ("后台/前台事件比 {0:N2}，最大间隔 {1:N1}s" -f $ratio, $maxGap); Action = $note }
  }

  # U6 多监听器叠加
  if ($lightEvents.Count -eq 0) {
    $verdicts += [pscustomobject]@{ Item = 'U6 监听叠加'; Verdict = 'UNDETERMINED'; Evidence = '代理没收到事件'; Action = '先修挂载点' }
  } elseif ($NativeUiStillUpdating -eq 'unknown') {
    $verdicts += [pscustomobject]@{ Item = 'U6 监听叠加'; Verdict = 'UNDETERMINED'; Evidence = "代理收到 $($lightEvents.Count) 条，原生 UI 未记录"; Action = '补 -NativeUiStillUpdating yes|no' }
  } elseif ($NativeUiStillUpdating -eq 'yes') {
    $verdicts += [pscustomobject]@{ Item = 'U6 监听叠加'; Verdict = 'PASS'; Evidence = '代理有包 + 原生 UI 仍刷新'; Action = '路线 B 可走' }
  } else {
    $verdicts += [pscustomobject]@{ Item = 'U6 监听叠加'; Verdict = 'FAIL'; Evidence = '代理有包但原生 UI 停更'; Action = '只能走路线 A（独立进程）' }
  }

  Write-Host ''
  $text = $verdicts | Format-Table -AutoSize -Wrap | Out-String
  Write-Host $text
  $verdicts | ConvertTo-Json -Depth 4 | Set-Content -Path (Join-Path $OutDir 'verdicts.json') -Encoding UTF8
  Write-Ok ("写成 " + (Join-Path $OutDir 'verdicts.json'))

  $bad = @($verdicts | Where-Object { $_.Verdict -ne 'PASS' }).Count
  if ($bad -gt 0) { exit 2 }
}

# ---------------------------------------------------------------- dispatch

switch ($Phase) {
  'preflight' { Invoke-Preflight }
  'tag' { Invoke-TagPhase }
  'presence' { Invoke-PresencePhase }
  'fields' { Invoke-FieldsPhase }
  'judge' { Invoke-Judge }
}
