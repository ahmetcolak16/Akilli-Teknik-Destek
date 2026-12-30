$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$short = (cmd.exe /d /c 'for %I in (.) do @echo %~sI').Trim()
$local = Join-Path $short 'postgresql-local'
$ctl = Join-Path $local 'postgres-runtime/pgsql/bin/pg_ctl.exe'
& $ctl -D "$local/postgres-local-data" status
if ($LASTEXITCODE -eq 3) {
    # Ayni veritabani portunu eski proje kullaniyorsa bu surum baslayamaz.
    if (Get-NetTCPConnection -LocalPort 55432 -State Listen -ErrorAction SilentlyContinue) {
        throw 'Baska bir proje kopyasinin veritabani acik (port 55432). Once onun klasorunde su komutu calistirin: powershell -ExecutionPolicy Bypass -File .\postgres.ps1 stop'
    }
    & "$PSScriptRoot/postgres.ps1" start
    if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL baslatilamadi.' }
} elseif ($LASTEXITCODE -ne 0) { throw 'PostgreSQL durumu kontrol edilemedi.' }

$address = 'http://127.0.0.1:5031'
function Test-DestekServer {
    try {
        $state = Invoke-RestMethod -Uri "$address/api/oturum" -TimeoutSec 2
        return $null -ne $state.kurulum
    } catch { return $false }
}
if (!(Test-DestekServer)) {
    dotnet build --nologo
    if ($LASTEXITCODE -ne 0) { throw 'Derleme basarisiz.' }
    $server = Start-Process -FilePath (Get-Command dotnet).Source -ArgumentList 'bin/Debug/net10.0/AkilliTeknikDestek.dll','--urls',$address -WindowStyle Hidden -PassThru
    for ($i = 0; $i -lt 30; $i++) {
        if ($server.HasExited) { throw 'Uygulama baslatilamadi. 5031 portunu kontrol edin.' }
        if (Test-DestekServer) { break }
        Start-Sleep -Milliseconds 350
    }
    if (!(Test-DestekServer)) { throw 'Veritabani veya uygulama baglantisi kurulamadi.' }
}
Start-Process $address
