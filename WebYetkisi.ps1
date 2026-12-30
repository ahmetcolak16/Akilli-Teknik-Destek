# Proje kökünden çalıştırılır. Mevcut sunucuda ikinci kez parola üretmez.
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location -LiteralPath $PSScriptRoot
$short=(cmd.exe /d /c 'for %I in (.) do @echo %~sI').Trim()
$bin="$short\postgresql-local\postgres-runtime\pgsql\bin"
$env:PGPASSFILE="$short\postgresql-local\postgres.pgpass"
$env:PGCLIENTENCODING='UTF8'
$env:PGUSER='postgres'
$env:PGPORT='55432'
$env:PGHOST='127.0.0.1'
$env:PGDATABASE='akilli_teknik_destek'
$PSNativeCommandUseErrorActionPreference=$true

$secret = Join-Path "$short/postgresql-local" 'web.pgpass'
$roleExists = & "$bin/psql.exe" -X -Atw -c "SELECT 1 FROM pg_roles WHERE rolname='destek_web'"
if (!$roleExists) {
    $password = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
    "CREATE ROLE destek_web LOGIN PASSWORD '$password';" | & "$bin/psql.exe" -X -w -v ON_ERROR_STOP=1
    [IO.File]::WriteAllText($secret, "127.0.0.1:55432:*:destek_web:$password")
} elseif (!(Test-Path -LiteralPath $secret)) {
    throw 'destek_web zaten var. Bu sunucunun web.pgpass dosyasını geri yükleyin.'
}
& "$bin/psql.exe" -X -w -v ON_ERROR_STOP=1 -f database/11_web_yetkileri.sql
