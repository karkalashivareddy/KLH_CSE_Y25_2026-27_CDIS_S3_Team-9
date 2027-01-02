[CmdletBinding()]
param(
    [string]$OutputPath = (Join-Path ([System.IO.Path]::GetTempPath()) 'CloudResilience\cloudresilience-review-candidate.zip'),
    [switch]$PreflightOnly
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$outputFullPath = [System.IO.Path]::GetFullPath($OutputPath)
$outputDirectory = Split-Path -Parent $outputFullPath
if (-not (Test-Path -LiteralPath $outputDirectory)) {
    New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null
}
if ($outputFullPath.StartsWith($repoRoot + [System.IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Choose an output directory outside the repository so the archive cannot package itself.'
}

# Reviewed source allowlist. Add a path only after checking it contains releasable
# project material. This intentionally omits raw/transient evidence, private data,
# media acquisition masters, dependency trees, and build/browser output.
$allowedFiles = @(
    'AGENTS.md', 'README.md', 'SECURITY.md', 'CODE_OF_CONDUCT.md', 'CONTRIBUTING.md',
    '.editorconfig', '.gitattributes', '.gitignore', '.gitleaksignore', '.dockerignore',
    '.github/workflows/ci.yml', '.github/workflows/ui-redesign-verification.yml',
    '.env.example', 'observability.env.example', 'compose.yaml',
    'docs/release/compose.isolated-ipam.yaml', 'docs/release/compose.mailpit.yaml',
    'apps/api/pom.xml', 'apps/api/mvnw', 'apps/api/mvnw.cmd', 'apps/api/Dockerfile', 'apps/api/Dockerfile.ci',
    'apps/api/.mvn/wrapper/maven-wrapper.properties',
    'apps/web/package.json', 'apps/web/package-lock.json', 'apps/web/Dockerfile',
    'apps/web/nginx.conf', 'apps/web/nginx-unprivileged.conf', 'apps/web/index.html',
    'apps/web/eslint.config.js', 'apps/web/playwright.config.ts', 'apps/web/tsconfig.json',
    'apps/web/tsconfig.app.json', 'apps/web/tsconfig.node.json', 'apps/web/vite.config.ts',
    'apps/web/scripts/capture-collection-details.mjs',
    'apps/web/scripts/capture-review-screenshots.mjs',
    'apps/web/scripts/capture-responsive-review.mjs',
    'docs/implementation/CLOUDRESILIENCE_MASTER_SPECIFICATION.md',
    'docs/implementation/MASTER_EXECUTION_TRACKER.md',
    'docs/CURRENT_RELEASE_STATUS.md',
    'docs/03-architecture/SYSTEM_ARCHITECTURE.md',
    'docs/03-architecture/DEPLOYMENT_ARCHITECTURE.md',
    'docs/03-architecture/DATA_ARCHITECTURE.md',
    'docs/03-architecture/DISASTER_RECOVERY_ARCHITECTURE.md',
    'docs/03-architecture/MULTI_CLOUD_PORTABILITY.md',
    'docs/10-deployment/LOCAL_DEVELOPMENT.md',
    'docs/10-deployment/FINAL_DEPLOYMENT_GUIDE.md',
    'docs/10-deployment/API_ENDPOINTS.md',
    'docs/10-deployment/TOOLCHAIN_VERSIONS.md',
    'docs/09-testing/FINAL_VALIDATION_MATRIX.md',
    'docs/03-architecture/EVENT_DRIVEN_ARCHITECTURE.md',
    'docs/03-architecture/EVENT_CATALOG.md',
    'docs/07-disaster-recovery/RESTORE_RUNBOOK.md',
    'docs/07-disaster-recovery/BACKUP_POLICY.md',
    'docs/07-disaster-recovery/FAILURE_SCENARIOS.md',
    'docs/07-disaster-recovery/DR_DRILL_RESULTS.md',
    'docs/12-disaster-recovery/FINAL_RECOVERY_SUMMARY.md'
    'docs/02-requirements/REQUIREMENTS_SPECIFICATION.md',
    'docs/02-requirements/ACCEPTANCE_CRITERIA.md',
    'docs/05-security/SECURITY_BASELINE.md',
    'docs/07-observability/ALERTING_RUNBOOK.md',
    'docs/assets/IMAGE_CREDITS.md', 'docs/assets/product-gallery-pilot.json', 'docs/assets/product-image-inventory.json',
    'docs/release/Invoke-IsolatedRelease.ps1', 'docs/release/Invoke-AuthenticatedAdminReview.ps1',
    'docs/release/Invoke-IsolatedRuntimeVerification.ps1', 'docs/release/New-ReviewCandidatePackage.ps1',
    'docs/release/evidence/frontend-verification-summary-20270102.json',
    'docs/release/evidence/backend-verification-summary-20270102.json',
    'docs/release/evidence/customer-checkout-one-shot-20270102.json',
    'docs/release/evidence/storefront-live-gates-20270102.json',
    'docs/release/evidence/password-recovery-live-20270102.json',
    'docs/release/evidence/trivy-api-summary-20270102.json',
    'docs/release/evidence/trivy-web-summary-20270102.json',
    'docs/release/evidence/container-scan-20270102/web-summary-3dad.json',
    'docs/release/evidence/container-scan-20270102/web-3dadf623036f35a9c57a71a8c7288c9d4530b46424c3acfba586eb7e38490ce1.json',
    'docs/release/evidence/zap-baseline-current-3dad-20270102.json',
    'docs/release/evidence/dast-20270102-3dad/report.json',
    'docs/release/evidence/dast-20270102-3dad/report.html',
    'docs/release/evidence/gitleaks-final-20270102.json',
    'docs/release/evidence/lint-final-20270102.log',
    'docs/release/evidence/typecheck-final-20270102.log',
    'docs/release/evidence/test-final-20270102.log',
    'docs/release/evidence/contrast-final-20270102.log',
    'docs/release/evidence/build-final-20270102.log',
    'docs/release/evidence/audit-final-20270102.log',
    'docs/release/evidence/zap-baseline-summary-20270102.json',
    'docs/release/evidence/zap-startup-diagnostic-3c-20270102.json',
    'docs/release/evidence/security-headers-summary-20270102.json',
    'docs/release/evidence/playwright-matrix-20270102.json',
    'docs/release/evidence/gated-workflows-3c-20270102.json',
    'docs/release/evidence/backend-focused-integration-3c-20270102.json',
    'docs/release/evidence/collections-check-20270102.json',
    'docs/release/evidence/collections-check-final-20270102.json',
    'docs/release/evidence/collections-check-current-20270102.json',
    'docs/release/evidence/gitleaks-summary-20270102.json',
    'docs/release/evidence/npm-audit-current-20270102.json',
    'docs/release/RELEASE_READINESS.md', 'docs/release/RELEASE_NOTES.md',
    'docs/release/RESILIENCE_VERIFICATION.md',
    'docs/release/ACCEPTANCE-CHECKLIST.md', 'docs/release/CONTINUE.md', 'docs/release/evidence-manifest.json',
    'docs/release/GATED-WORKFLOW-EXECUTION-MATRIX.md',
    'docs/release/evidence/redis-outage-check.mjs', 'docs/release/evidence/rabbitmq-outage-check.mjs',
    'docs/release/evidence/rabbitmq-outage-check.test.mjs',
    'docs/release/evidence/write-unique-recovery-evidence.mjs',
    'docs/release/evidence/recovery-evidence-path.test.mjs',
    'docs/release/evidence/postgres-recovery-20270101T195625Z.json',
    'docs/release/evidence/commerce-targeted-integration-20270102.json',
    'docs/release/evidence/lighthouse-current/summary.json',
    'docs/release/evidence/lighthouse-current/candidate-binding.json',
    'docs/release/evidence/lighthouse-final-20270102/controlled-summary.json',
    'docs/release/evidence/lighthouse-final-20270102-3c/controlled-summary.json',
    'docs/release/evidence/gallery-semantic-review-20270102.json',
    'docs/release/evidence/redis-recovery-20270101T193925Z.json',
    'docs/release/evidence/rabbitmq-recovery-20270101T194519Z.json',
    'docs/release/visual-review/README.md', 'docs/release/visual-review/index.html',
    'docs/release/visual-review/manifest.json',
    'scripts/seed-full-demo-catalog.sql', 'scripts/seed-development-catalog.sql',
    'infrastructure/scripts/Backup-Postgres.ps1', 'infrastructure/scripts/Restore-Postgres-Isolated.ps1',
    'infrastructure/scripts/Test-PostgresE2ERecovery.sh',
    'infrastructure/scripts/Test-PostgresE2ERecovery.evidence.test.mjs',
    'infrastructure/scripts/Get-Recovery-Status.ps1',
    'infrastructure/scripts/Seed-E2E-Catalog.ps1'
)
$allowedTrees = @(
    'apps/api/src',
    'apps/web/src',
    'apps/web/e2e',
    'apps/web/scripts',
    'docs/release/visual-review/screenshots',
    'docs/release/visual-review/responsive-20270101',
    'docs/release/visual-review/responsive-20270102',
    'apps/web/public',
    'infrastructure',
    'observability'
)
$excludedDirectoryNames = @('.git', 'node_modules', 'target', 'dist', 'build', 'coverage',
    'playwright-report', 'test-results', 'browser-profile', 'browser-profiles', 'cache', 'caches',
    '.cache', '.vite', '.m2', '.gradle', '__pycache__', '.pytest_cache', '.terraform',
    '.npm', '.next', '.nuxt', 'venv', '.venv', 'vendor', 'logs', 'artifacts',
    'assets-source', 'source-masters', 'acquisition', 'tmp')
$excludedExtensions = @('.pem', '.key', '.p12', '.pfx', '.db', '.sqlite', '.dump', '.bak', '.psd', '.xcf', '.ai')
$blockedNamePattern = '(^|[._-])(\.env|secrets?|credentials?|passwords?|tokens?)([._-]|$)'
# This exact file is reviewed sanitized result metadata; it contains no credentials or reset material.
$reviewedSafePathExceptions = @(
    '.env.example',
    'observability.env.example',
    'apps/api/src/main/resources/db/migration/V13__add_credential_recovery.sql',
    'apps/api/src/main/resources/db/migration/V15__persist_password_recovery_rate_limit.sql',
    'apps/web/src/motion/tokens.test.ts',
    'apps/web/src/motion/tokens.ts',
    'apps/web/src/styles/tokens.css',
    'apps/web/scripts/check-auth-review-credential-boundary.test.mjs',
    'docs/release/evidence/password-recovery-live-20270102.json'
)
function Test-BlockedPackagePath([string]$Path, [string]$Name) {
    if ($Path -in $reviewedSafePathExceptions) { return $false }
    if ($Name -match $blockedNamePattern) { return $true }
    if ([System.IO.Path]::GetExtension($Name) -ieq '.env') { return $true }
    return $false
}

$stage = Join-Path $outputDirectory ('.cloudresilience-package-' + [Guid]::NewGuid().ToString('N'))
$extract = Join-Path $outputDirectory ('.cloudresilience-verify-' + [Guid]::NewGuid().ToString('N'))
try {
    New-Item -ItemType Directory -Path $stage | Out-Null
    $relativePaths = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach ($relative in $allowedFiles) { [void]$relativePaths.Add($relative) }
    foreach ($tree in $allowedTrees) {
        $absoluteTree = Join-Path $repoRoot $tree
        if (-not (Test-Path -LiteralPath $absoluteTree -PathType Container)) { continue }
        Get-ChildItem -LiteralPath $absoluteTree -File -Recurse | ForEach-Object {
            $relative = $_.FullName.Substring($repoRoot.Length).TrimStart('\').Replace('\', '/')
            $segments = $relative.Split('/')
            if ($segments | Where-Object { $excludedDirectoryNames -contains $_ }) { return }
            if ($excludedExtensions -contains $_.Extension.ToLowerInvariant()) { return }
            if (Test-BlockedPackagePath -Path $relative -Name $_.Name) { return }
            [void]$relativePaths.Add($relative)
        }
    }

    $files = foreach ($relative in ($relativePaths | Sort-Object)) {
        $source = Join-Path $repoRoot ($relative.Replace('/', [System.IO.Path]::DirectorySeparatorChar))
        if (-not (Test-Path -LiteralPath $source -PathType Leaf)) { continue }
        $segments = $relative.Split('/')
        if ($segments | Where-Object { $excludedDirectoryNames -contains $_ }) { continue }
        if ([System.IO.Path]::GetExtension($source).ToLowerInvariant() -in $excludedExtensions) { continue }
        if (Test-BlockedPackagePath -Path $relative -Name ([System.IO.Path]::GetFileName($source))) { continue }
        $destination = Join-Path $stage ($relative.Replace('/', [System.IO.Path]::DirectorySeparatorChar))
        if ($PreflightOnly) {
            [pscustomobject]@{ Path = $relative; Hash = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash }
        } else {
            $parent = Split-Path -Parent $destination
            New-Item -ItemType Directory -Path $parent -Force | Out-Null
            Copy-Item -LiteralPath $source -Destination $destination
            [pscustomobject]@{ Path = $relative; Hash = (Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash }
        }
    }
    if (-not $files) { throw 'The allowlist produced an empty package.' }

    $manifestPath = Join-Path $stage 'PACKAGE-SHA256.json'
    $manifest = [ordered]@{
        kind = 'local-review-candidate'
        generatedUtc = [DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ssZ')
        files = @($files | ForEach-Object { [ordered]@{ path = $_.Path; sha256 = $_.Hash } })
    }
    if ($PreflightOnly) {
        [ordered]@{
            status = 'PREFLIGHT_OK'
            outputTarget = $outputFullPath
            files = $manifest.files
        } | ConvertTo-Json -Depth 5 -Compress
        return
    }
    $manifest | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $manifestPath -Encoding utf8
    if (Test-Path -LiteralPath $outputFullPath) { throw "Output already exists: $outputFullPath" }
    Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $outputFullPath -CompressionLevel Optimal

    New-Item -ItemType Directory -Path $extract | Out-Null
    Expand-Archive -LiteralPath $outputFullPath -DestinationPath $extract
    $extractedManifest = Get-Content -LiteralPath (Join-Path $extract 'PACKAGE-SHA256.json') -Raw | ConvertFrom-Json
    foreach ($entry in $extractedManifest.files) {
        $path = Join-Path $extract ($entry.path.Replace('/', [System.IO.Path]::DirectorySeparatorChar))
        if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Archive is missing $($entry.path)." }
        if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $entry.sha256) { throw "Hash mismatch: $($entry.path)." }
    }
    $expectedArchivePaths = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    [void]$expectedArchivePaths.Add('PACKAGE-SHA256.json')
    foreach ($entry in $extractedManifest.files) { [void]$expectedArchivePaths.Add($entry.path.Replace('\', '/')) }
    $actualArchivePaths = Get-ChildItem -LiteralPath $extract -File -Recurse | ForEach-Object {
        $_.FullName.Substring($extract.Length).TrimStart('\').Replace('\', '/')
    }
    foreach ($relative in $actualArchivePaths) {
        if (-not $expectedArchivePaths.Contains($relative)) { throw "Archive contains an unmanifested file: $relative." }
    }
    if ($actualArchivePaths.Count -ne $expectedArchivePaths.Count) {
        throw 'Archive file set does not exactly match the package manifest.'
    }
    $archiveHash = (Get-FileHash -LiteralPath $outputFullPath -Algorithm SHA256).Hash
    Set-Content -LiteralPath ($outputFullPath + '.sha256') -Value ($archiveHash + '  ' + [System.IO.Path]::GetFileName($outputFullPath)) -Encoding ascii
    Write-Output "Review candidate created: $outputFullPath"
    Write-Output "Archive SHA-256: $archiveHash"
    Write-Output "Validated files: $($extractedManifest.files.Count)"
    Write-Output 'Classification: local review candidate; release gates and owner authorization remain separate.'
}
finally {
    if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
    if (Test-Path -LiteralPath $extract) { Remove-Item -LiteralPath $extract -Recurse -Force }
}
