<#
.SYNOPSIS
  Creates the Play upload key for 1 Darjeeling, once, outside the repository.

.DESCRIPTION
  Google Play binds a listing to the first key that signs an upload for it. Lose that key and
  you cannot publish an update to the listing again — not with a new key, not with support's
  help — so this key is generated once, backed up somewhere durable, and never regenerated.

  That is also why it is not the key `build-apk.ps1` makes on its own. That one lives in an
  ignored directory with a password written in the script, which is exactly right for handing a
  tester an APK and exactly wrong for the key that owns your listing forever.

  Enrol in Play App Signing when you create the release (it is the default for new apps). Google
  then holds the *app signing* key and this one becomes only your *upload* key — which means a
  compromise here is recoverable: support can reset an upload key, they cannot reset an app
  signing key.

  The key is written outside the repo by default, because `credentials/` being gitignored is one
  `git add -f` away from not being.

.EXAMPLE
  pwsh scripts/make-upload-key.ps1
  Generates a strong password, prints it once, and tells you what to do with it.

.EXAMPLE
  pwsh scripts/make-upload-key.ps1 -Path D:\keys\1darjeeling-upload.jks -Password (Read-Host -AsSecureString)
#>
param(
  # Where the key goes. Anywhere but the working tree.
  [string]$Path = (Join-Path $env:USERPROFILE '.1darjeeling\upload-key.jks'),
  [string]$Alias = 'upload',
  # Omit and a 32-character random one is generated and printed.
  [string]$Password
)

$ErrorActionPreference = 'Stop'

if (-not $env:JAVA_HOME) {
  $jbr = "$env:ProgramFiles\Android\Android Studio\jbr"
  if (Test-Path $jbr) { $env:JAVA_HOME = $jbr }
  else { throw "No JAVA_HOME and no Android Studio JDK at $jbr. Install a JDK 17+." }
}
$keytool = Join-Path $env:JAVA_HOME 'bin\keytool.exe'
if (-not (Test-Path $keytool)) { throw "No keytool at $keytool." }

# Overwriting an existing upload key destroys it. If this is a second machine, copy the key
# across rather than making another one — two keys means two listings.
if (Test-Path $Path) {
  throw @"
A key already exists at $Path.

Refusing to overwrite it: if this is the key your listing was created with, regenerating it
locks you out of publishing updates permanently. Copy the existing key to this machine instead,
or pass -Path somewhere else if you genuinely want a second, unrelated key.
"@
}

if (-not $Password) {
  # 32 chars from a set with no lookalikes, so it survives being read off a screen once.
  $alphabet = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'.ToCharArray()
  $bytes = [byte[]]::new(64)
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $Password = -join (0..31 | ForEach-Object { $alphabet[$bytes[$_] % $alphabet.Length] })
  $generated = $true
}

New-Item -ItemType Directory -Force -Path (Split-Path $Path -Parent) | Out-Null

# PKCS12, not the legacy JKS format: keytool warns on JKS and tells you to migrate, and under
# PKCS12 the store and key passwords must match anyway — so there is one secret, not two that
# drift apart.
#
# 10000 days is ~27 years. Play requires the certificate to outlast 22 October 2033.
& $keytool -genkeypair -v `
  -keystore $Path -storetype PKCS12 `
  -alias $Alias -keyalg RSA -keysize 2048 -validity 10000 `
  -storepass $Password -keypass $Password `
  -dname "CN=1 Darjeeling, OU=Studio 1947, O=Studio 1947, L=Darjeeling, ST=West Bengal, C=IN" | Out-Null

Write-Host ""
Write-Host "Upload key created" -ForegroundColor Green
Write-Host "  $Path" -ForegroundColor Green
Write-Host ""

& $keytool -list -v -keystore $Path -storepass $Password -alias $Alias |
  Select-String 'SHA256:' | ForEach-Object { Write-Host "  Fingerprint $($_.Line.Trim())" -ForegroundColor Green }

if ($generated) {
  Write-Host ""
  Write-Host "  Password: $Password" -ForegroundColor Yellow
  Write-Host "  This is shown once and is not stored anywhere. Put it in a password manager now." -ForegroundColor Yellow
}

$esc = $Path -replace "'", "''"
Write-Host ""
Write-Host "Back up BOTH the file and the password, in two places you will still have in five years." -ForegroundColor Yellow
Write-Host ""
Write-Host "Then, in the shell you build from:" -ForegroundColor Cyan
Write-Host ""
Write-Host "    `$env:ONEDARJEELING_STORE_FILE     = '$esc'"
Write-Host "    `$env:ONEDARJEELING_STORE_PASSWORD = '<the password above>'"
Write-Host "    `$env:ONEDARJEELING_KEY_ALIAS      = '$Alias'"
Write-Host "    `$env:ONEDARJEELING_KEY_PASSWORD   = '<the password above>'"
Write-Host "    pwsh scripts/build-apk.ps1 -Bundle"
Write-Host ""
