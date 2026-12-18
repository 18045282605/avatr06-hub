param(
  [Parameter(Mandatory=$true)][string]$OutDir,
  [string]$Tag = 'state',
  [int]$Frames = 10,
  [string]$Adb = 'C:\AndroidDev\sdk\platform-tools\adb.exe',
  [string]$Serial = 'R3258H241597'
)
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
function Cap([string]$name, [string]$disp) {
  $p = Join-Path $OutDir $name
  $fs = [IO.File]::Create($p)
  $psi = New-Object Diagnostics.ProcessStartInfo
  $psi.FileName = $Adb
  $psi.Arguments = "-s $Serial exec-out screencap -p -d $disp"
  $psi.RedirectStandardOutput = $true
  $psi.UseShellExecute = $false
  $pr = [Diagnostics.Process]::Start($psi)
  $pr.StandardOutput.BaseStream.CopyTo($fs)
  $fs.Close(); $pr.WaitForExit()
}
$ts = New-Object System.Collections.Generic.List[string]
& $Adb -s $Serial exec-out screencap -p -d 1 > (Join-Path $OutDir "$Tag-d1-baseline.png")
& $Adb -s $Serial exec-out screencap -p -d 0 > (Join-Path $OutDir "$Tag-d0-baseline.png")
for ($i=1; $i -le $Frames; $i++) {
  $t = [DateTime]::Now.ToString('HH:mm:ss.fff')
  Cap ("$Tag-d1-frame-{0:d2}.png" -f $i) 1
  $ts.Add("$i $t $([DateTime]::Now.ToString('HH:mm:ss.fff'))")
  Start-Sleep -Milliseconds 50
}
$ts | Set-Content (Join-Path $OutDir "$Tag-frames-timestamps.txt")
& $Adb -s $Serial shell "dumpsys window windows" > (Join-Path $OutDir "$Tag-window-windows.txt")
& $Adb -s $Serial shell "dumpsys SurfaceFlinger --list" > (Join-Path $OutDir "$Tag-SF-list.txt")
& $Adb -s $Serial shell "dumpsys activity activities" > (Join-Path $OutDir "$Tag-activities.txt")
"done $Tag frames=$Frames"