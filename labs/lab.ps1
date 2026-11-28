# Lab kit helper (Windows). Run: .\labs\lab.ps1 help
# If scripts are blocked:
#   powershell -ExecutionPolicy Bypass -File .\labs\lab.ps1 doctor
$ErrorActionPreference = 'Stop'
$cmd = if ($args.Count -gt 0) { [string]$args[0] } else { 'help' }
$rest = @(if ($args.Count -gt 1) { $args[1..($args.Count - 1)] })
$dir = $PSScriptRoot
$all = '--profile','db','--profile','kafka','--profile','redis','--profile','obs'

$envFile = Join-Path $dir '.env'
if (Test-Path $envFile) {
  foreach ($line in Get-Content $envFile) {
    if ($line -match '^(LP_[A-Z0-9_]+)=(.*)$') {
      if (-not [Environment]::GetEnvironmentVariable($Matches[1])) {
        [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2].Trim())
      }
    }
  }
}

function Get-Setting($name, $default) {
  $v = [Environment]::GetEnvironmentVariable($name)
  if ($v) { $v } else { $default }
}
$project = Get-Setting 'COMPOSE_PROJECT_NAME' 'lp-labs'

function Invoke-Compose {
  & docker compose -f (Join-Path $dir 'compose.yml') @args
}

function Get-Services($p) {
  switch ($p) {
    'db'    { 'postgres' }
    'kafka' { 'kafka' }
    'redis' { 'redis' }
    'obs'   { 'postgres'; 'lgtm' }
    default { throw "unknown profile '$p' (use db, kafka, redis, obs)" }
  }
}

function Start-Lab($profiles) {
  if (-not $profiles) { throw 'usage: lab.ps1 up db|kafka|redis|obs [...]' }
  $flags = @()
  foreach ($p in $profiles) { $null = Get-Services $p; $flags += '--profile', $p }
  Invoke-Compose @flags up -d --wait
  if ($LASTEXITCODE -ne 0) {
    throw 'Start failed. Run .\labs\lab.ps1 doctor for the likely cause.'
  }
  foreach ($p in $profiles) {
    switch ($p) {
      'db'    { "Postgres: localhost:$(Get-Setting LP_PG_PORT 5432) user=postgres password=lab" }
      'kafka' { "Kafka:    localhost:$(Get-Setting LP_KAFKA_PORT 9092)" }
      'redis' { "Redis:    localhost:$(Get-Setting LP_REDIS_PORT 6379)" }
      'obs'   { "Grafana:  http://localhost:$(Get-Setting LP_GRAFANA_PORT 3000) (admin/admin)" }
    }
  }
}

function Stop-Lab($profiles) {
  if (-not $profiles) { Invoke-Compose @all down; return }
  foreach ($p in $profiles) { $null = Get-Services $p }
  foreach ($p in $profiles) {
    $svc = @(Get-Services $p)
    Invoke-Compose @all rm -s -f -v @svc
  }
}

function Reset-Lab($profiles) {
  if (-not $profiles) { throw 'usage: lab.ps1 reset db|kafka|redis|obs|all' }
  if ($profiles[0] -eq 'all') { Invoke-Compose @all down -v; return }
  foreach ($p in $profiles) { $null = Get-Services $p }
  Stop-Lab $profiles
  if (($profiles -contains 'db') -or ($profiles -contains 'obs')) {
    Invoke-Compose @all rm -s -f -v postgres
    & docker volume rm -f "${project}_pgdata" | Out-Null
  }
  Start-Lab $profiles
}

function Test-PortBusy($port) {
  $client = New-Object System.Net.Sockets.TcpClient
  try { $client.Connect('127.0.0.1', [int]$port); $true }
  catch { $false }
  finally { $client.Close() }
}

function Test-Lab {
  $script:bad = $false
  function Ok($m) { Write-Host "  OK    $m" }
  function Fail($m, $fix) {
    Write-Host "  FAIL  $m"; Write-Host "        fix: $fix"; $script:bad = $true
  }
  function Warn($m, $fix) { Write-Host "  WARN  $m"; Write-Host "        fix: $fix" }
  $ErrorActionPreference = 'Continue'

  $dockerOk = $false
  if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Fail 'docker not found' 'winget install Docker.DockerDesktop'
  } else {
    docker info *> $null
    if ($LASTEXITCODE -ne 0) { Fail 'Docker is not running' 'start Docker Desktop' }
    else { Ok 'Docker is running'; $dockerOk = $true }

    $v = (docker compose version --short 2>$null) -replace '^v', ''
    if (-not $v) { Fail 'docker compose (v2) not found' 'update Docker Desktop' }
    elseif ([version]($v -replace '[-+].*$', '') -lt [version]'2.20') {
      Fail "docker compose $v is too old" 'update Docker Desktop'
    } else { Ok "docker compose $v" }
  }

  $java = if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin\java.exe' } else { 'java' }
  $jfix = 'winget install EclipseAdoptium.Temurin.21.JDK, then set JAVA_HOME and reopen the terminal'
  if (-not (Get-Command $java -ErrorAction SilentlyContinue)) {
    Fail 'Java not found' $jfix
  } else {
    $text = (& $java -version 2>&1 | Out-String)
    if ($text -match 'version "(1\.)?(\d+)') {
      $major = [int]$Matches[2]
      if ($major -lt 17) { Fail "Java $major is too old" $jfix } else { Ok "Java $major" }
    }
  }

  $mine = ''
  if ($dockerOk) { $mine = (Invoke-Compose @all ps --format '{{.Ports}}' 2>$null) -join ' ' }
  $ports = @(
    @('Postgres','LP_PG_PORT',5432), @('Kafka','LP_KAFKA_PORT',9092),
    @('Redis','LP_REDIS_PORT',6379), @('Grafana','LP_GRAFANA_PORT',3000),
    @('OTLP-gRPC','LP_OTLP_GRPC_PORT',4317), @('OTLP-HTTP','LP_OTLP_HTTP_PORT',4318),
    @('Loki','LP_LOKI_PORT',3100), @('App','LP_APP_PORT',8080))
  foreach ($e in $ports) {
    $name, $var, $port = $e
    $port = Get-Setting $var $port
    if (-not (Test-PortBusy $port)) { Ok "port $port free ($name)" }
    elseif ($mine -match ":$port->") { Ok "port $port used by this lab kit ($name)" }
    else {
      Warn "port $port is already in use ($name)" `
        "find it: netstat -ano | findstr :$port (or docker ps), stop it, or add $var=$([int]$port + 10000) to labs\.env"
    }
  }

  if ($dockerOk) {
    $names = @((Get-Setting LP_PG_CONTAINER 'pg-lab'), (Get-Setting LP_KAFKA_CONTAINER 'kafka-lab'),
      (Get-Setting LP_REDIS_CONTAINER 'redis-lab'), (Get-Setting LP_LGTM_CONTAINER 'lgtm'))
    foreach ($c in $names) {
      $owner = docker container inspect -f '{{ index .Config.Labels \"com.docker.compose.project\" }}' $c 2>$null
      if ($LASTEXITCODE -eq 0 -and $owner -ne $project) {
        Warn "a container named '$c' exists outside the lab kit" `
          "if it is an old manual lab container: docker rm -f $c (its data is lost)"
      }
    }
  }

  if ($script:bad) { Write-Host 'Fix the FAIL lines above.'; exit 1 }
  Write-Host 'Ready (check any WARN above).'
}

function Invoke-InService($svc, $argv) {
  $flags = @()
  if ([Console]::IsInputRedirected) { $flags += '-T' }
  Invoke-Compose @all exec @flags $svc @argv
}

switch -Wildcard ($cmd) {
  'up'        { Start-Lab $rest }
  'down'      { Stop-Lab $rest }
  'reset'     { Reset-Lab $rest }
  'status'    { Invoke-Compose @all ps -a }
  'logs'      { Invoke-Compose @all logs -f --tail=100 @rest }
  'doctor'    { Test-Lab }
  'psql'      { Invoke-InService postgres (@('psql','-U','postgres') + $rest) }
  'redis-cli' { Invoke-InService redis (@('redis-cli') + $rest) }
  'kafka-*'   {
    $tool = "/opt/kafka/bin/$($cmd -replace '\.sh$', '').sh"
    $argv = @($tool)
    if (-not ($rest -match '^--bootstrap-server')) {
      $argv += '--bootstrap-server', 'localhost:9092'
    }
    Invoke-InService kafka ($argv + $rest)
  }
  'app'       {
    Push-Location (Join-Path $dir 'starter')
    try {
      $mvn = @('spring-boot:run')
      # PowerShell splits "db,redis" into an array, so join it back
      if ($rest) { $mvn += "-Dspring-boot.run.profiles=$($rest -join ',')" }
      if ($env:LP_JVM_ARGS) { $mvn += "-Dspring-boot.run.jvmArguments=$($env:LP_JVM_ARGS)" }
      & .\mvnw.cmd @mvn
    } finally { Pop-Location }
  }
  default {
    @'
Usage: .\labs\lab.ps1 <verb>
  doctor                      check Docker, compose, Java, ports
  up db|kafka|redis|obs ...   start and wait until healthy
  down [profile ...]          stop (database data is kept); no arg = all
  reset profile...|all        wipe data and start fresh ('all' only wipes)
  status                      show lab containers
  logs [service]              follow logs
  app [profiles]              run the starter app, e.g. app "db,redis"
                              JVM flags: $env:LP_JVM_ARGS="-Xmx256m"
  psql [args]                 psql inside Postgres
  redis-cli [args]            redis-cli inside Redis
  kafka-topics [args]         any Kafka tool (--bootstrap-server added)
'@
  }
}
