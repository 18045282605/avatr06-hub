param(
  [string]$Img = "$PSScriptRoot\..\out\avatr-blade-test.png"
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
$bmp = [System.Drawing.Bitmap]::FromFile((Resolve-Path $Img).Path)
$W = $bmp.Width; $H = $bmp.Height
"IMAGE ${W}x${H}"

function Luma($c) { 0.2126 * $c.R + 0.7152 * $c.G + 0.0722 * $c.B }
function Rel($v) { $s = $v / 255.0; if ($s -le 0.04045) { $s / 12.92 } else { [Math]::Pow((($s + 0.055) / 1.055), 2.4) } }

function RowStats($y, $x0, $x1) {
  $vals = @()
  for ($x = $x0; $x -le $x1; $x++) { $vals += (Luma $bmp.GetPixel($x, $y)) }
  $min = ($vals | Measure-Object -Minimum).Minimum
  $max = ($vals | Measure-Object -Maximum).Maximum
  $mean = ($vals | Measure-Object -Average).Average
  $thr = $mean + ($max - $min) / 4
  $cross = 0; $above = $false
  foreach ($v in $vals) { if (-not $above -and $v -gt $thr) { $cross++; $above = $true } elseif ($above -and $v -le $thr) { $above = $false } }
  $period = if ($cross -gt 0) { [Math]::Round(($x1 - $x0 + 1) / $cross, 2) } else { 0 }
  [pscustomobject]@{ y = $y; x0 = $x0; x1 = $x1; min = [Math]::Round($min,1); max = [Math]::Round($max,1); mean = [Math]::Round($mean,2); amp = [Math]::Round($max - $min,1); crossings = $cross; period = $period }
}

function Contrast($x0, $y0, $x1, $y1) {
  $rel = @()
  for ($y = $y0; $y -le $y1; $y += 1) {
    for ($x = $x0; $x -le $x1; $x += 2) {
      $c = $bmp.GetPixel($x, $y)
      $rel += (Rel $c.R) * 0.2126 + (Rel $c.G) * 0.7152 + (Rel $c.B) * 0.0722
    }
  }
  $sorted = $rel | Sort-Object
  $n = $sorted.Count
  $p50 = $sorted[[int]($n * 0.50)]
  $p95 = $sorted[[int]($n * 0.95)]
  [pscustomobject]@{ box = "x$x0..$x1 y$y0..$y1"; p50 = [Math]::Round($p50,4); p95 = [Math]::Round($p95,4); CR = [Math]::Round((($p95 + 0.05) / ($p50 + 0.05)), 2) }
}

"--- 底色采样（应为紫黑：B > R > G） ---"
foreach ($p in @(@(100,10), @(100,280), @(2016,10), @(2016,280), @(3900,140))) {
  $c = $bmp.GetPixel($p[0], $p[1])
  "({0},{1}) #{2:X2}{3:X2}{4:X2}  luma={5}" -f $p[0], $p[1], $c.R, $c.G, $c.B, [Math]::Round((Luma $c),1)
}

"--- 排线：排线区 vs 无排线区 ---"
RowStats 250 100 400 | Format-List
RowStats 250 3900 4000 | Format-List

"--- 折线刃端点（x=300 应在上升段，x=1000 应在水平段 y=178） ---"
foreach ($x in @(300, 1000)) {
  $best = -1; $bestY = -1
  for ($y = 60; $y -le 260; $y++) {
    $l = Luma $bmp.GetPixel($x, $y)
    if ($l -gt $best) { $best = $l; $bestY = $y }
  }
  "x=$x  bladeY=$bestY  maxLuma=$([Math]::Round($best,1))"
}

"--- 文字对比度（p95 / p50 相对亮度） ---"
Contrast 1700 60 2332 152 | Format-List
Contrast 1700 170 2332 196 | Format-List
Contrast 1700 28 2332 48 | Format-List

$bmp.Dispose()
