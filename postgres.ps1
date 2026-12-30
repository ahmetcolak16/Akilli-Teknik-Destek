param(
    [Parameter(Mandatory)]
    [ValidateSet('start', 'connect', 'stop')]
    [string]$Action
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

# PostgreSQL can use the Windows short path when the parent folder contains Ç.
Push-Location -LiteralPath $PSScriptRoot
try {
    $root = (cmd.exe /d /c 'for %I in (.) do @echo %~sI').Trim()
} finally {
    Pop-Location
}
$local = Join-Path $root 'postgresql-local'
$bin = Join-Path $local 'postgres-runtime/pgsql/bin'
$data = Join-Path $local 'postgres-local-data'
$log = Join-Path $local 'postgres.log'

switch ($Action) {
    'start' { & "$bin/pg_ctl.exe" -D $data -l $log -w start }
    'connect' {
        $previousPassFile = $env:PGPASSFILE
        try {
            $env:PGPASSFILE = Join-Path $local 'postgres.pgpass'
            & "$bin/psql.exe" -X -w -h 127.0.0.1 -p 55432 -U postgres -d akilli_teknik_destek
        } finally {
            $env:PGPASSFILE = $previousPassFile
        }
    }
    'stop' { & "$bin/pg_ctl.exe" -D $data -w stop }
}
