$ErrorActionPreference = 'Continue'
$root = (Get-Location).Path
$out = Join-Path $root 'docs/qa/evidence/scans'
$snapshot = if ($env:TRIVY_SNAPSHOT) { $env:TRIVY_SNAPSHOT } else { 'C:\Users\karka\AppData\Local\Temp\opencode\cr-trivy-src' }
$utf8 = [System.Text.UTF8Encoding]::new($false)
$trivy = 'aquasec/trivy@sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb'
$gitleaks = 'zricethezav/gitleaks@sha256:b5918eb91b8d2473cec722f066abb4352e4ffdc4ec9f4283ec143aba9ec9ebc4'
$osv = 'ghcr.io/google/osv-scanner@sha256:9be0f77070b6b7f554287884a4f8dcc492a8add085c8c663f2e8e3627e8cbb03'
$results = @()

function Save-Text([string]$name, $lines) {
  $text = (@($lines | Where-Object { $null -ne $_ } | ForEach-Object { $_.ToString() }) -join "`n") + "`n"
  [System.IO.File]::WriteAllText((Join-Path $out $name), $text, $utf8)
}

function Run-Record([string]$name, [string[]]$arguments) {
  $raw = & docker @arguments 2>&1
  $code = $LASTEXITCODE
  $lines = @($raw | Where-Object { $null -ne $_ } | ForEach-Object { $_.ToString() })
  Save-Text $name $lines
  $script:results += [pscustomobject]@{ Name = $name; Exit = $code; Lines = $lines.Count }
  "$name exit=$code lines=$($lines.Count)"
}

if (-not (Test-Path -LiteralPath $snapshot)) {
  throw "Trivy snapshot directory not found: $snapshot"
}

Save-Text 'scanner-versions.txt' @(
  "date=$(Get-Date -Format o)",
  "commit=$(git rev-parse HEAD)",
  "trivy=$trivy",
  "gitleaks=$gitleaks",
  "osv=$osv",
  "trivy_snapshot=$snapshot"
)

# The snapshot excludes .git, node_modules, target, dist and caches. Offline
# mode and --skip-files pom.xml prevent Maven Central 429s during Trivy fs;
# Maven dependencies are covered by the image scan and OSV instead.
Run-Record 'trivy-fs.log' @(
  'run', '--rm', '-v', "${snapshot}:/repo:ro", '-v', "${out}:/out", '-v', 'cr-trivy-cache:/root/.cache',
  $trivy, 'fs', '--skip-db-update', '--skip-java-db-update', '--offline-scan', '--scanners', 'vuln',
  '--skip-files', 'pom.xml', '--format', 'json', '--output', '/out/trivy-fs.json', '/repo'
)
Run-Record 'trivy-api-image.log' @(
  'run', '--rm', '-v', '/var/run/docker.sock:/var/run/docker.sock', '-v', "${out}:/out", '-v', 'cr-trivy-cache:/root/.cache',
  $trivy, 'image', '--skip-db-update', '--skip-java-db-update', '--offline-scan', '--scanners', 'vuln',
  '--format', 'json', '--output', '/out/trivy-api-image.json', 'cr-e2e-baseline-api:latest'
)
Run-Record 'trivy-web-image.log' @(
  'run', '--rm', '-v', '/var/run/docker.sock:/var/run/docker.sock', '-v', "${out}:/out", '-v', 'cr-trivy-cache:/root/.cache',
  $trivy, 'image', '--skip-db-update', '--skip-java-db-update', '--offline-scan', '--scanners', 'vuln',
  '--format', 'json', '--output', '/out/trivy-web-image.json', 'cloudresilience-web:latest'
)
Run-Record 'gitleaks.log' @(
  'run', '--rm', '-v', "${root}:/repo", '-v', "${out}:/out",
  $gitleaks, 'detect', '--source', '/repo', '--report-format', 'json', '--report-path', '/out/gitleaks.json', '--no-banner'
)
Run-Record 'osv.log' @(
  'run', '--rm', '-v', "${root}:/repo:ro", '-v', "${out}:/out",
  $osv, 'scan', 'source', '-r', '--format', 'json', '--output', '/out/osv.json', '--verbosity', 'error', '/repo'
)

Save-Text 'scanner-results.txt' ($results | ForEach-Object { "$($_.Name) exit=$($_.Exit) lines=$($_.Lines)" })
'DONE'
