@echo off
REM Avatr06 read-only probe - adb collection script (Windows / cmd)
REM Read-only: pull report, 60s logcat regex, dumpsys display/displayPolicy, package & permissions.
REM Never calls displayPolicy disable/enable, audioZoneSwitch, setLockSoundEnable; never touches Xinghe app.
REM Usage: collect.bat [output-dir]

setlocal EnableExtensions
set "PKG=com.avatr06.probe"
set "OUTDIR=%~1"
if "%OUTDIR%"=="" (
  for /f "delims=" %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmmss"') do set "TS=%%i"
  set "OUTDIR=probe-out\%TS%"
)

where adb >nul 2>nul
if errorlevel 1 (
  echo [ERROR] adb not found in PATH
  exit /b 2
)

set "STATE="
for /f "delims=" %%s in ('adb get-state 2^>^&1') do set "STATE=%%s"
if not "%STATE%"=="device" (
  echo [ERROR] adb state="%STATE%", expected "device". Check USB and authorization.
  exit /b 2
)

set "USER_ID="
for /f "delims=" %%u in ('adb shell am get-current-user 2^>nul') do set "USER_ID=%%u"
set "USER_ID=%USER_ID: =%"
if not defined USER_ID set "USER_ID=0"

set "SERIAL="
for /f "delims=" %%s in ('adb get-serialno 2^>nul') do set "SERIAL=%%s"

if not exist "%OUTDIR%" mkdir "%OUTDIR%"

echo [collect] serial=%SERIAL% user=%USER_ID% out=%OUTDIR%

REM ---- 1. pull report ----
echo [1/5] pull report ...
set "REPORT_SRC="
for /l %%a in (1,1,3) do (
  if not defined REPORT_SRC call :trypull "/sdcard/avatr06-probe/report.txt"
  if not defined REPORT_SRC call :trypull "/storage/emulated/%USER_ID%/avatr06-probe/report.txt"
  if not defined REPORT_SRC call :trypull "/storage/emulated/0/avatr06-probe/report.txt"
  if not defined REPORT_SRC call :trypull "/sdcard/Android/data/%PKG%/files/report.txt"
  if not defined REPORT_SRC call :trypull "/storage/emulated/%USER_ID%/Android/data/%PKG%/files/report.txt"
  if not defined REPORT_SRC timeout /t 2 /nobreak >nul
)
if defined REPORT_SRC (
  echo   report ^<- %REPORT_SRC%
) else (
  echo   [WARN] report.txt not found. Launch %PKG% first; see operation sheet.
)

REM ---- 2. 60s logcat regex ----
echo [2/5] capture 60s logcat (regex filter) ...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p = Start-Process -FilePath 'adb' -ArgumentList 'logcat','-v','threadtime','-T','1' -RedirectStandardOutput '%OUTDIR%\logcat-60s-raw.tmp' -RedirectStandardError '%OUTDIR%\logcat-60s.err' -PassThru -WindowStyle Hidden; Start-Sleep -Seconds 60; try { $p.Kill() } catch {}; Start-Sleep -Milliseconds 300"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$re='AVATR06_PROBE|VEHICLE_SIGNAL|vendor\.huawei\.hardware\.automotive\.vehicle|Tuanjie|DriveFeature|Vehicle\.Body\.Speed|Vehicle\.Drivetrain\.Transmission\.Gear|hwIviManager|displayPolicy|cluster_panel|LightManager|SteeringWheelManager|TransmissionManager|SpeedManager|BatteryManager|DrivingModeManager|SecurityException|Permission Denial'; if (Test-Path -LiteralPath '%OUTDIR%\logcat-60s-raw.tmp') { Get-Content -LiteralPath '%OUTDIR%\logcat-60s-raw.tmp' | Select-String -Pattern $re | ForEach-Object { $_.Line } | Set-Content -LiteralPath '%OUTDIR%\logcat-60s.txt' -Encoding UTF8 }"
if exist "%OUTDIR%\logcat-60s-raw.tmp" del "%OUTDIR%\logcat-60s-raw.tmp"

adb logcat -d -v threadtime >"%OUTDIR%\logcat-buffered-raw.tmp" 2>nul
powershell -NoProfile -ExecutionPolicy Bypass -Command "$re='AVATR06_PROBE|VEHICLE_SIGNAL|vendor\.huawei\.hardware\.automotive\.vehicle|Tuanjie|DriveFeature|Vehicle\.Body\.Speed|Vehicle\.Drivetrain\.Transmission\.Gear|hwIviManager|displayPolicy|cluster_panel|LightManager|SteeringWheelManager|TransmissionManager|SpeedManager|BatteryManager|DrivingModeManager|SecurityException|Permission Denial'; if (Test-Path -LiteralPath '%OUTDIR%\logcat-buffered-raw.tmp') { Get-Content -LiteralPath '%OUTDIR%\logcat-buffered-raw.tmp' | Select-String -Pattern $re | ForEach-Object { $_.Line } | Set-Content -LiteralPath '%OUTDIR%\logcat-probe-buffered.txt' -Encoding UTF8 }"
if exist "%OUTDIR%\logcat-buffered-raw.tmp" del "%OUTDIR%\logcat-buffered-raw.tmp"

REM ---- 3. dumpsys display / window / displayPolicy / SurfaceFlinger (read-only) ----
echo [3/5] export dumpsys display / window / displayPolicy / SurfaceFlinger ...
adb shell dumpsys display >"%OUTDIR%\dumpsys-display.txt" 2>&1
adb shell dumpsys window displays >"%OUTDIR%\dumpsys-window-displays.txt" 2>&1
adb shell dumpsys window windows >"%OUTDIR%\dumpsys-window-windows.txt" 2>&1
adb shell dumpsys hwIviManager displayPolicy >"%OUTDIR%\dumpsys-displayPolicy.txt" 2>&1
adb shell dumpsys SurfaceFlinger --list >"%OUTDIR%\SurfaceFlinger-list.txt" 2>&1
adb shell dumpsys SurfaceFlinger >"%OUTDIR%\SurfaceFlinger.txt" 2>&1

REM Read-only summary of cluster_panel / SR / overlay / bounds / layer / visibility / flags
powershell -NoProfile -ExecutionPolicy Bypass -Command "$re='cluster_panel|DisplayDeviceInfo|DisplayInfo\{|mDisplayId=|layerStack|LayerStack|uniqueId|Display: mDisplayId|DisplayContent|Window #[0-9]+|Window\{|mOwnerUid=|package=|mAttrs=|mFrame=|mBounds=|mLayer|mBaseLayer=|mSubLayer=|Frames:|frame=|mViewVisibility=|mHasSurface=|mHidden|mObscured=|mPolicyVisibility=|isVisible=|isOnScreen=|mAlpha=|mShownAlpha|mSurface=|Surface: shown|layer=|parent=|Requested w=|mCurrentFocus|mFocusedApp|[Rr]emote[Ss]creen|(^|[^A-Za-z])SR([^A-Za-z]|$)|SurfaceView|NOT_TOUCHABLE|NOT_FOCUSABLE|fl=|fmt=|format=|alpha=|Visible layers|Not visible layers|Layer 0x|\* Layer|geomLayerBounds=|geomCrop=|z=|Z=|Display [0-9]|visible'; $o=@(); foreach ($f in @('dumpsys-display.txt','dumpsys-window-displays.txt','dumpsys-window-windows.txt')) { $o += ('===== ' + $f + ' ====='); $p = Join-Path '%OUTDIR%' $f; if (Test-Path -LiteralPath $p) { $o += (Get-Content -LiteralPath $p | Select-String -Pattern $re | ForEach-Object { $_.Line } | Select-Object -First 500) } }; $o += '===== SurfaceFlinger-list.txt (full) ====='; $p = Join-Path '%OUTDIR%' 'SurfaceFlinger-list.txt'; if (Test-Path -LiteralPath $p) { $o += (Get-Content -LiteralPath $p | Select-Object -First 500) }; $o += '===== SurfaceFlinger.txt ====='; $p = Join-Path '%OUTDIR%' 'SurfaceFlinger.txt'; if (Test-Path -LiteralPath $p) { $o += (Get-Content -LiteralPath $p | Select-String -Pattern $re | ForEach-Object { $_.Line } | Select-Object -First 600) }; $o | Set-Content -LiteralPath '%OUTDIR%\sr-window-extract.txt' -Encoding UTF8"

REM ---- 4. package & permissions ----
echo [4/5] export package & permissions ...
adb shell dumpsys package %PKG% >"%OUTDIR%\dumpsys-package-probe.txt" 2>&1
adb shell pm list packages >"%OUTDIR%\pm-list-packages.txt" 2>&1
adb shell pm list permissions -g -d >"%OUTDIR%\pm-list-permissions.txt" 2>&1
adb shell cmd appops get %PKG% >"%OUTDIR%\appops-probe.txt" 2>&1

REM ---- 5. device info ----
echo [5/5] device info ...
> "%OUTDIR%\device-info.txt" echo serial=%SERIAL%
>>"%OUTDIR%\device-info.txt" echo current_user=%USER_ID%
for /f "delims=" %%a in ('adb shell getprop ro.product.model 2^>nul') do >>"%OUTDIR%\device-info.txt" echo model=%%a
for /f "delims=" %%a in ('adb shell getprop ro.product.manufacturer 2^>nul') do >>"%OUTDIR%\device-info.txt" echo manufacturer=%%a
for /f "delims=" %%a in ('adb shell getprop ro.build.version.release 2^>nul') do >>"%OUTDIR%\device-info.txt" echo android_release=%%a
for /f "delims=" %%a in ('adb shell getprop ro.build.version.sdk 2^>nul') do >>"%OUTDIR%\device-info.txt" echo sdk=%%a
for /f "delims=" %%a in ('adb shell pm path %PKG% 2^>nul') do >>"%OUTDIR%\device-info.txt" echo pm_path=%%a

echo [collect] done. files:
dir /b "%OUTDIR%"
if defined REPORT_SRC (
  echo [collect] report=%OUTDIR%\report.txt
  exit /b 0
) else (
  echo [collect] [WARN] report missing; see files above.
  exit /b 3
)

:trypull
set "CAND=%~1"
set "HAS="
for /f "delims=" %%y in ('adb shell "if [ -f '%CAND%' ]; then echo YES; fi" 2^>nul') do set "HAS=%%y"
if not "%HAS%"=="YES" exit /b 1
adb pull "%CAND%" "%OUTDIR%\report.txt" >nul 2>nul
if exist "%OUTDIR%\report.txt" set "REPORT_SRC=%CAND%"
exit /b 0
