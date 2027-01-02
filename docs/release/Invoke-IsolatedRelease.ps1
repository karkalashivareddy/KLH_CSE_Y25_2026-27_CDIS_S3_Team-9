[CmdletBinding()]
param(
    [ValidateSet('Validate', 'RebuildWeb', 'RebuildApi', 'Status')]
    [string] $Action = 'Validate'
)

$ErrorActionPreference = 'Stop'
$Project = 'cloudresilience-release-20261230'
$ComposeFiles = @(
    'compose.yaml',
    'docs/release/compose.isolated-ipam.yaml',
    'docs/release/compose.mailpit.yaml'
)
$Expected = @{
    WEB_PORT = '15180'
    API_PORT = '18180'
    POSTGRES_DB = 'cloudresilience_release_20261230'
    RELEASE_WEB_ORIGIN = 'http://127.0.0.1:15180'
    APP_CORS_ALLOWED_ORIGINS = 'http://127.0.0.1:15180'
}
$Services = @('web', 'api', 'postgres', 'redis', 'rabbitmq', 'mailpit')
$Repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
Set-Location $Repo

function Invoke-Docker {
    param([string[]] $Arguments)
    & docker @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "docker $($Arguments -join ' ') failed with exit code $LASTEXITCODE"
    }
}

function Invoke-Compose {
    param([string[]] $Arguments)
    $prefix = @('compose', '-p', $Project)
    foreach ($file in $ComposeFiles) { $prefix += @('-f', $file) }
    Invoke-Docker -Arguments ($prefix + $Arguments)
}

function Get-Container {
    param([string] $Service)
    $name = "$Project-$Service-1"
    $raw = & docker inspect $name 2>$null
    if ($LASTEXITCODE -ne 0) { throw "Expected owned container '$name' is not present." }
    return @($raw | ConvertFrom-Json)[0]
}

function Assert-ProjectAndPorts {
    $configText = Invoke-Compose -Arguments @('config', '--format', 'json') | Out-String
    $config = $configText | ConvertFrom-Json
    if ($config.name -ne $Project) { throw "Compose project mismatch: '$($config.name)'" }
    foreach ($service in $Services) {
        if (-not $config.services.PSObject.Properties[$service]) { throw "Compose service '$service' missing." }
    }

    $expectedPorts = @(@{ Service = 'web'; Container = 8080; Host = '15180' },
                       @{ Service = 'api'; Container = 8080; Host = '18180' },
                       @{ Service = 'mailpit'; Container = 8025; Host = '18027' })
    foreach ($item in $expectedPorts) {
        $published = @($config.services.($item.Service).ports | Where-Object { [int]$_.target -eq $item.Container })
        if ($published.Count -ne 1 -or [string]$published[0].published -ne $item.Host) {
            throw "Compose port mismatch for $($item.Service): expected host $($item.Host) -> container $($item.Container)."
        }
    }
}

function Assert-RunningProject {
    foreach ($service in $Services) {
        $container = Get-Container -Service $service
        if ($container.Config.Labels.'com.docker.compose.project' -ne $Project -or
            $container.Config.Labels.'com.docker.compose.service' -ne $service) {
            throw "Container ownership mismatch for service '$service'."
        }
        if ($container.State.Status -ne 'running' -or $container.State.Health.Status -ne 'healthy') {
            throw "Service '$service' is not healthy (state=$($container.State.Status), health=$($container.State.Health.Status))."
        }
        Write-Host ("HEALTHY {0} container={1} image={2}" -f $service, $container.Id.Substring(0, 12), $container.Image)
    }

    $database = Get-Container -Service 'postgres'
    $dataMount = @($database.Mounts | Where-Object { $_.Destination -eq '/var/lib/postgresql/data' -and $_.Type -eq 'volume' })
    if ($dataMount.Count -ne 1 -or $dataMount[0].Name -notlike "$Project*postgres*") {
        throw 'PostgreSQL is not using the expected project-scoped persistent data volume; refusing release operation.'
    }
    $databaseEnv = @($database.Config.Env)
    $databaseName = @($databaseEnv | Where-Object { $_ -like 'POSTGRES_DB=*' } | Select-Object -First 1)
    if ($databaseName.Count -eq 0) { $databaseName = 'POSTGRES_DB=cloudresilience' }
    $databaseName = ($databaseName[0] -split '=', 2)[1]
    if ($databaseName -ne 'cloudresilience_release_20261230') { throw "Unexpected isolated PostgreSQL database '$databaseName'." }
    $api = Get-Container -Service 'api'
    $datasource = @($api.Config.Env | Where-Object { $_ -like 'SPRING_DATASOURCE_URL=*' } | Select-Object -First 1)
    if ($datasource.Count -ne 1 -or $datasource[0] -notmatch '^SPRING_DATASOURCE_URL=jdbc:postgresql://postgres:5432/cloudresilience_release_20261230(?:\?|$)') {
        throw 'API is not configured to use the project-local cloudresilience_release_20261230 PostgreSQL database.'
    }
    Write-Host ("DATABASE_VOLUME {0}" -f $dataMount[0].Name)
    Write-Host ("DATABASE_IDENTITY {0}" -f $databaseName)
}

function Wait-ProjectHealth {
    param([int] $TimeoutSeconds = 90)
    $deadline = [DateTime]::UtcNow.AddSeconds($TimeoutSeconds)
    do {
        $pending = @()
        foreach ($service in $Services) {
            $container = Get-Container -Service $service
            if ($container.Config.Labels.'com.docker.compose.project' -ne $Project -or
                $container.Config.Labels.'com.docker.compose.service' -ne $service) {
                throw "Container ownership mismatch for service '$service'."
            }
            if ($container.State.Status -ne 'running') {
                throw "Service '$service' entered state '$($container.State.Status)' during startup."
            }
            if ($container.State.Health.Status -eq 'unhealthy') { throw "Service '$service' is unhealthy after rebuild." }
            if ($container.State.Health.Status -ne 'healthy') { $pending += $service }
        }
        if ($pending.Count -eq 0) { return }
        Start-Sleep -Seconds 2
    } while ([DateTime]::UtcNow -lt $deadline)
    throw "Services did not become healthy within ${TimeoutSeconds}s: $($pending -join ', ')."
}

function Assert-Http {
    param([string] $Uri, [int[]] $AllowedStatus, [string] $Label)
    try {
        $response = Invoke-WebRequest -UseBasicParsing -Uri $Uri -TimeoutSec 10
        $status = [int]$response.StatusCode
    } catch {
        if ($_.Exception.Response) { $status = [int]$_.Exception.Response.StatusCode }
        else { throw "$Label request failed: $($_.Exception.Message)" }
    }
    if ($AllowedStatus -notcontains $status) { throw "$Label returned HTTP $status." }
    Write-Host ("HTTP {0} {1}" -f $status, $Label)
}

function Assert-ReleaseCandidate {
    Assert-ProjectAndPorts
    Assert-RunningProject
    $api = Get-Container -Service 'api'
    $apiEnv = @($api.Config.Env)
    $mailHost = @($apiEnv | Where-Object { $_ -like 'SPRING_MAIL_HOST=*' } | Select-Object -First 1)
    $mailPort = @($apiEnv | Where-Object { $_ -like 'SPRING_MAIL_PORT=*' } | Select-Object -First 1)
    $recoverySender = @($apiEnv | Where-Object { $_ -like 'APP_RECOVERY_SENDER=*' } | Select-Object -First 1)
    $recoveryPage = @($apiEnv | Where-Object { $_ -like 'APP_RECOVERY_RESET_PAGE=*' } | Select-Object -First 1)
    if ($mailHost.Count -ne 1 -or $mailHost[0] -ne 'SPRING_MAIL_HOST=mailpit' -or
        $mailPort.Count -ne 1 -or $mailPort[0] -ne 'SPRING_MAIL_PORT=1025') {
        throw 'API email delivery is not bound to the project-local Mailpit service.'
    }
    if ($recoverySender.Count -ne 1 -or $recoverySender[0] -ne 'APP_RECOVERY_SENDER=noreply@cloudresilience.local' -or
        $recoveryPage.Count -ne 1 -or $recoveryPage[0] -ne 'APP_RECOVERY_RESET_PAGE=http://127.0.0.1:15180/reset-password') {
        throw 'Password recovery is not configured with the local sender and isolated review reset URL.'
    }
    Write-Host 'MAILPIT_SMTP mailpit:1025'
    Write-Host 'PASSWORD_RECOVERY local sender + isolated review URL'
    Assert-Http -Uri 'http://127.0.0.1:15180/' -AllowedStatus @(200) -Label 'homepage'
    $catalog = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:15180/catalog' -TimeoutSec 10
    if ([int]$catalog.StatusCode -ne 200) { throw "Catalog returned HTTP $([int]$catalog.StatusCode)." }
    if ($catalog.Content -notmatch '<link rel="modulepreload" href="/assets/catalog-[^"]+\.js" />' -or
        $catalog.Content -match 'rel="preload" as="fetch"[^>]*/api/v1/products') {
        throw 'Catalog HTML must preload its route module and leave product data loading to the deduplicated API prefetch.'
    }
    Write-Host 'HTTP 200 catalog with expected product preload'
    Assert-Http -Uri 'http://127.0.0.1:15180/api/v1/products?page=0&size=12&sort=name&direction=asc' -AllowedStatus @(200) -Label 'API proxy'
    Assert-Http -Uri 'http://127.0.0.1:15180/actuator/health' -AllowedStatus @(403, 404) -Label 'public Actuator denial'

    $web = Get-Container -Service 'web'
    $image = & docker image inspect $web.Config.Image --format '{{.Id}}'
    if ($LASTEXITCODE -ne 0 -or $image.Trim() -ne $web.Image) { throw 'Running web container image identity does not match the local candidate image.' }
    Write-Host ("WEB_IMAGE {0}" -f $web.Image)

    $preloadVerifier = Join-Path $Repo 'apps/web/scripts/verify-catalog-preload.mjs'
    & node $preloadVerifier 'http://127.0.0.1:15180'
    if ($LASTEXITCODE -ne 0) { throw "Catalog preload browser verification failed with exit code $LASTEXITCODE." }
}

$previous = @{}
foreach ($key in $Expected.Keys) { $previous[$key] = [Environment]::GetEnvironmentVariable($key, 'Process') }
try {
    foreach ($key in $Expected.Keys) { [Environment]::SetEnvironmentVariable($key, $Expected[$key], 'Process') }

    if ($Action -ne 'Status') { Assert-ProjectAndPorts }
    if ($Action -eq 'RebuildWeb') {
        Assert-RunningProject
        $catalogResponse = & curl.exe --fail --silent --show-error --max-time 10 'http://127.0.0.1:18180/api/v1/products?page=0&size=12&sort=name&direction=asc'
        if ($LASTEXITCODE -ne 0) { throw 'Could not read the public default catalog page for the lead-image preload.' }
        $catalogPage = ($catalogResponse | Out-String) | ConvertFrom-Json
        $leadProduct = @($catalogPage.content | Select-Object -First 1)
        if ($leadProduct.Count -ne 1 -or [string]::IsNullOrWhiteSpace([string]$leadProduct[0].sku)) {
            throw 'The public default catalog page did not contain a lead product.'
        }
        $mediaManifestPath = Join-Path $Repo 'apps/web/src/assets/runtimeProductMedia.json'
        $mediaManifest = Get-Content -LiteralPath $mediaManifestPath -Raw | ConvertFrom-Json
        $mediaProperty = $mediaManifest.PSObject.Properties[[string]$leadProduct[0].sku]
        if (-not $mediaProperty -or -not $mediaProperty.Value.primary -or -not $mediaProperty.Value.srcSet) {
            throw "The reviewed responsive media map has no preload candidate for lead SKU '$($leadProduct[0].sku)'."
        }
        $leadImage = [string]$mediaProperty.Value.primary
        $leadSrcSet = [string]$mediaProperty.Value.srcSet
        if ($leadImage -notmatch '^/images/products/responsive/[A-Za-z0-9][A-Za-z0-9._-]*\.webp$' -or
            $leadSrcSet -notmatch '^/images/products/responsive/[A-Za-z0-9][A-Za-z0-9._-]*\.webp [1-9][0-9]*w(?:, /images/products/responsive/[A-Za-z0-9][A-Za-z0-9._-]*\.webp [1-9][0-9]*w)*$') {
            throw 'The reviewed catalog lead media does not use safe local responsive image paths.'
        }
        Write-Host ("CATALOG_LEAD_PRELOAD sku={0} image={1}" -f $leadProduct[0].sku, $leadImage)
        Invoke-Compose -Arguments @('build', '--build-arg', "CATALOG_LEAD_IMAGE=$leadImage", '--build-arg', "CATALOG_LEAD_SRCSET=$leadSrcSet", 'web') | Out-Host
        # Always bind the running service to the exact image just built. Compose
        # may otherwise keep an older container when a local tag was retargeted.
        Invoke-Compose -Arguments @('up', '-d', '--no-deps', '--force-recreate', 'web') | Out-Host
        Wait-ProjectHealth
        Assert-ProjectAndPorts
    }
    if ($Action -eq 'RebuildApi') {
        Assert-RunningProject
        Invoke-Compose -Arguments @('build', 'api') | Out-Host
        Invoke-Compose -Arguments @('up', '-d', '--no-deps', '--force-recreate', 'api') | Out-Host
        Wait-ProjectHealth
        Assert-ProjectAndPorts
    }

    if ($Action -eq 'Status') { Assert-RunningProject }
    else { Assert-ReleaseCandidate }
    Write-Host ("RELEASE_ORCHESTRATION_OK project={0} action={1}" -f $Project, $Action)
} finally {
    foreach ($key in $Expected.Keys) { [Environment]::SetEnvironmentVariable($key, $previous[$key], 'Process') }
}
