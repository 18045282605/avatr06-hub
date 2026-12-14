param(
  [string]$Html = "$PSScriptRoot\..\render\pd-long-card.html",
  [string]$Out  = "$PSScriptRoot\..\out\pd-long-card.png"
)
$ErrorActionPreference = "Stop"
$edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
if (-not (Test-Path $edge)) { throw "Edge not found: $edge" }
New-Item -ItemType Directory -Force -Path (Split-Path $Out) | Out-Null
$url = "file:///" + ((Resolve-Path $Html).Path -replace '\\','/')
$profile = Join-Path $env:TEMP ("edge-shot-" + [guid]::NewGuid().ToString("N"))
$prev = $ErrorActionPreference
$ErrorActionPreference = "Continue"
& $edge --headless=new --disable-gpu --no-first-run --no-default-browser-check `
        --hide-scrollbars --force-device-scale-factor=1 `
        --user-data-dir="$profile" --window-size=4032,284 --screenshot="$Out" $url 2>$null | Out-Null
$ErrorActionPreference = $prev
Start-Sleep -Milliseconds 500
Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile($Out)
$w = $b.Width; $h = $b.Height
$b.Dispose()
if ($w -ne 4032 -or $h -ne 284) { throw "screenshot size $w x $h, expected 4032 x 284" }
"SIZE_OK ${w}x${h}"
"OUT $Out"
(Get-FileHash $Out -Algorithm SHA256).Hash
