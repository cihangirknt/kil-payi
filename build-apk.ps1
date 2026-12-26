# Kıl Payı — Tek Komutla Android APK Derleme Betiği
$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$jdkParent = Join-Path $env:LOCALAPPDATA "Programs\jdk-21"
$sdkDir = Join-Path $env:LOCALAPPDATA "Android\Sdk"

if (-not $env:JAVA_HOME -or -not (Test-Path (Join-Path $env:JAVA_HOME "bin\javac.exe"))) {
  $jdkFound = Get-ChildItem $jdkParent -Directory -ErrorAction SilentlyContinue |
    Where-Object { Test-Path (Join-Path $_.FullName "bin\javac.exe") } |
    Select-Object -First 1
  if (-not $jdkFound) {
    throw "JDK 21 bulunamadı: $jdkParent"
  }
  $env:JAVA_HOME = $jdkFound.FullName
}

$env:ANDROID_HOME = $sdkDir
$env:ANDROID_SDK_ROOT = $sdkDir
$env:PATH = "$env:JAVA_HOME\bin;$sdkDir\platform-tools;$env:PATH"

Write-Host "==> 1/4 Web derlemesi (npm.cmd run build)..." -ForegroundColor Cyan
Set-Location $projectRoot
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw "Web derlemesi başarısız." }

Write-Host "==> 2/4 Capacitor Android senkronizasyonu..." -ForegroundColor Cyan
npx.cmd cap sync android
if ($LASTEXITCODE -ne 0) { throw "Capacitor sync başarısız." }

Write-Host "==> 3/4 Gradle Debug APK derlemesi..." -ForegroundColor Cyan
Set-Location (Join-Path $projectRoot "android")
.\gradlew.bat assembleDebug
if ($LASTEXITCODE -ne 0) { throw "Gradle APK derlemesi başarısız." }

Write-Host "==> 4/4 APK kopyalanıyor..." -ForegroundColor Cyan
$releaseDir = Join-Path $projectRoot "release"
New-Item -ItemType Directory -Force -Path $releaseDir | Out-Null
$srcApk = Join-Path $projectRoot "android\app\build\outputs\apk\debug\app-debug.apk"
$dstApk = Join-Path $releaseDir "KilPayi-v1.0.0-debug.apk"
Copy-Item -Path $srcApk -Destination $dstApk -Force

$sizeMB = [math]::Round((Get-Item $dstApk).Length / 1MB, 2)
Write-Host ""
Write-Host "HAZIR! APK: $dstApk ($sizeMB MB)" -ForegroundColor Green
