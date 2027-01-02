param(
    [switch]$BuildAndStart,
    [switch]$RunFocusedWebKit
)

# Run from a normal developer PowerShell after Docker Desktop reports healthy.
# This script only targets the dedicated release Compose project. It never stops,
# removes, prunes or migrates another project. No credentials are written here.
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$project = 'cloudresilience-release-20261230'
$composeFiles = @('-f', (Join-Path $repo 'compose.yaml'), '-f', (Join-Path $repo 'docs/release/compose.isolated-ipam.yaml'), '-f', (Join-Path $repo 'docs/release/compose.mailpit.yaml'))
$env:WEB_PORT = '15180'
$env:API_PORT = '18180'
$env:POSTGRES_PORT = '15432'
$env:RABBITMQ_PORT = '15673'
$env:RABBITMQ_MANAGEMENT_PORT = '25672'
$env:POSTGRES_DB = 'cloudresilience_release_20261230'
$env:RELEASE_WEB_ORIGIN = 'http://127.0.0.1:15180'
$env:APP_CORS_ALLOWED_ORIGINS = 'http://127.0.0.1:15180,http://127.0.0.1:5174'

function Assert-LastExit([string]$action) {
    if ($LASTEXITCODE -ne 0) { throw "$action failed with exit code $LASTEXITCODE" }
}

function Get-OwnedContainer([string]$service) {
    $ids = @(& docker compose -p $project @composeFiles ps -q $service)
    $lookupExit = $LASTEXITCODE
    if ($lookupExit -ne 0) { throw "Compose lookup for $service failed with exit code $lookupExit" }
    $id = $ids | Select-Object -First 1
    if ([string]::IsNullOrWhiteSpace($id)) { throw "Expected isolated service '$service' is not present." }
    $raw = & docker inspect $id.Trim()
    Assert-LastExit "Container inspection for $service"
    $container = @($raw | ConvertFrom-Json)[0]
    if ($container.Config.Labels.'com.docker.compose.project' -ne $project -or
        $container.Config.Labels.'com.docker.compose.service' -ne $service) {
        throw "Container ownership mismatch for '$service'; refusing runtime verification."
    }
    if ($container.State.Status -ne 'running' -or $container.State.Health.Status -ne 'healthy') {
        throw "Isolated service '$service' is not healthy (state=$($container.State.Status), health=$($container.State.Health.Status))."
    }
    return $container
}

function Assert-IsolatedRuntimeIdentity {
    foreach ($service in @('web', 'api', 'postgres', 'redis', 'rabbitmq', 'mailpit')) {
        $null = Get-OwnedContainer $service
    }
    $database = Get-OwnedContainer 'postgres'
    $dataMount = @($database.Mounts | Where-Object { $_.Destination -eq '/var/lib/postgresql/data' -and $_.Type -eq 'volume' })
    if ($dataMount.Count -ne 1 -or $dataMount[0].Name -notlike "$project*postgres*") {
        throw 'PostgreSQL is not using the expected project-scoped data volume; refusing runtime verification.'
    }
    $databaseName = @($database.Config.Env | Where-Object { $_ -like 'POSTGRES_DB=*' } | Select-Object -First 1)
    if ($databaseName.Count -ne 1 -or ($databaseName[0] -split '=', 2)[1] -ne 'cloudresilience_release_20261230') {
        throw 'PostgreSQL database identity is not the approved isolated release database.'
    }
    $api = Get-OwnedContainer 'api'
    $datasource = @($api.Config.Env | Where-Object { $_ -like 'SPRING_DATASOURCE_URL=*' } | Select-Object -First 1)
    if ($datasource.Count -ne 1 -or $datasource[0] -notmatch '^SPRING_DATASOURCE_URL=jdbc:postgresql://postgres:5432/cloudresilience_release_20261230(?:\?|$)') {
        throw 'API datasource is not bound to the approved isolated PostgreSQL database.'
    }
    Write-Output "runtime_identity=isolated project=$project database=cloudresilience_release_20261230 volume=$($dataMount[0].Name)"
}

Push-Location $repo
try {
    $branch = (git branch --show-current).Trim()
    if ($branch -ne 'release/hardening') { throw "Wrong branch: $branch" }
    Write-Output "branch=$branch head=$((git rev-parse HEAD).Trim())"
    docker info --format 'engine={{.ServerVersion}}'
    Assert-LastExit 'Docker daemon check'
    docker compose -p $project @composeFiles config --quiet
    Assert-LastExit 'Isolated Compose configuration'

    if ($BuildAndStart) {
        # Compose may reuse only resources carrying this exact project label.
        # Target both application services explicitly: `up web` can leave an
        # already-running API container on an older image after `--build`.
        # Persistent database, cache and broker volumes remain attached.
        docker compose -p $project @composeFiles up -d --build --force-recreate --wait --wait-timeout 180 api web
        Assert-LastExit 'Isolated Compose startup'
    }

    docker compose -p $project @composeFiles ps
    Assert-LastExit 'Isolated Compose status'
    Assert-IsolatedRuntimeIdentity
    $health = Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:15180/api/v1/products?size=1'
    if ($health.StatusCode -ne 200) { throw "Public API proxy returned $($health.StatusCode)" }
    $actuatorStatus = $null
    try {
        $actuatorStatus = (Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:15180/actuator/health').StatusCode
    } catch [System.Net.WebException] {
        if ($_.Exception.Response) { $actuatorStatus = [int]$_.Exception.Response.StatusCode }
    }
    if ($actuatorStatus -ne 404) { throw "Public Actuator returned $actuatorStatus, expected 404" }

    if ($RunFocusedWebKit) {
        $portOwner = Get-NetTCPConnection -LocalPort 5174 -State Listen -ErrorAction SilentlyContinue
        if ($portOwner) { throw "Port 5174 is occupied by PID $($portOwner.OwningProcess); inspect it before running Playwright" }
        Push-Location (Join-Path $repo 'apps/web')
        try {
            npm.cmd run build
            Assert-LastExit 'Current-source web build'
            $env:E2E_PRODUCTION_PREVIEW = '1'
            $env:E2E_API_TARGET = 'http://127.0.0.1:18180'
            $env:E2E_WEB_PORT = '5174'
            $env:E2E_BROWSERS = 'webkit'
            $env:E2E_CHECKOUT = '1'
            $productPage = Invoke-RestMethod 'http://127.0.0.1:18180/api/v1/products?size=1'
            $activeProduct = $productPage.content | Where-Object { $_.status -eq 'ACTIVE' -and $_.available_quantity -gt 0 } | Select-Object -First 1
            if (-not $activeProduct) { throw 'Isolated API has no active stocked product for checkout verification' }
            $env:E2E_PRODUCT_ID = $activeProduct.id
            $env:E2E_PRODUCT_NAME = $activeProduct.name
            npm.cmd run test:e2e -- e2e/shopper.spec.ts --project=webkit-desktop --workers=1 --grep 'customer can add a seeded product and complete simulated checkout'
            Assert-LastExit 'Focused WebKit checkout'
        } finally { Pop-Location }
    }
} finally { Pop-Location }
