param([int]$Port = 3307)
$ErrorActionPreference = 'Stop'
$projectDirectory = Split-Path -Parent $PSScriptRoot
$localDirectory = Join-Path $projectDirectory '.local'
$dataDirectory = Join-Path $localDirectory 'mysql'
$serverPath = 'C:\xampp\mysql\bin\mysqld.exe'
$installerPath = 'C:\xampp\mysql\bin\mysql_install_db.exe'
if (-not (Test-Path -LiteralPath $serverPath)) { throw 'XAMPP MySQL bulunamadı. .env.local dosyasını kendi MySQL sunucunuza göre düzenleyin.' }
$client = [System.Net.Sockets.TcpClient]::new()
try { $connected = $client.ConnectAsync('127.0.0.1', $Port).Wait(500) } catch { $connected = $false } finally { $client.Dispose() }
if ($connected) { Write-Output "127.0.0.1:$Port portunda MySQL zaten çalışıyor."; exit 0 }
New-Item -ItemType Directory -Force -Path $localDirectory | Out-Null
if (-not (Test-Path -LiteralPath (Join-Path $dataDirectory 'mysql'))) {
    & $installerPath "--datadir=$dataDirectory" "--port=$Port"
    if ($LASTEXITCODE -ne 0) { throw 'Yerel veritabanı hazırlanamadı.' }
}
$arguments = @('--no-defaults', '--basedir=C:\xampp\mysql', "--datadir=`"$dataDirectory`"", "--port=$Port", '--bind-address=127.0.0.1', '--skip-log-bin', "--log-error=`"$localDirectory\mysql-error.log`"")
$process = Start-Process -FilePath $serverPath -ArgumentList $arguments -WindowStyle Hidden -PassThru
Write-Output "Yerel MySQL başlatıldı. Port: $Port; PID: $($process.Id). Veriler: $dataDirectory"
