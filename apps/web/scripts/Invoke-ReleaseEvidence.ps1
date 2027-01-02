param()
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../../..')).Path
$web = Join-Path $root 'apps/web'
$out = Join-Path $root 'docs/release/evidence'
New-Item -ItemType Directory -Path $out -Force | Out-Null
$commit = (git -C $root rev-parse HEAD).Trim()
$nodeVersion = (node --version).Trim()
$npmVersion = (npm.cmd --version).Trim()
$checks = @(
  @{ name='lint'; args=@('run','lint') },
  @{ name='typecheck'; args=@('run','typecheck') },
  @{ name='test'; args=@('run','test','--','--reporter=dot') },
  @{ name='contrast'; args=@('run','check:contrast') },
  @{ name='build'; args=@('run','build') },
  @{ name='audit'; args=@('audit') }
)
$entries = @()
Push-Location $web
try {
  foreach ($check in $checks) {
    $log = Join-Path $out ($check.name + '.log')
    # Capture native stdout/stderr without PowerShell 5.1's native-stream wrapper.
    $startInfo = New-Object System.Diagnostics.ProcessStartInfo
    $startInfo.FileName = $env:ComSpec
    $command = 'npm.cmd ' + ($check.args -join ' ')
    $startInfo.Arguments = '/d /s /c "' + $command + '"'
    $startInfo.WorkingDirectory = $web
    $startInfo.UseShellExecute = $false
    $startInfo.CreateNoWindow = $true
    $startInfo.RedirectStandardOutput = $true
    $startInfo.RedirectStandardError = $true
    $process = New-Object System.Diagnostics.Process
    $process.StartInfo = $startInfo
    if (-not $process.Start()) { throw ('Unable to start: ' + $command) }
    $stdoutTask = $process.StandardOutput.ReadToEndAsync()
    $stderrTask = $process.StandardError.ReadToEndAsync()
    $process.WaitForExit()
    $stdout = $stdoutTask.GetAwaiter().GetResult()
    $stderr = $stderrTask.GetAwaiter().GetResult()
    $code = $process.ExitCode
    $process.Dispose()
    [System.IO.File]::WriteAllText($log, $stdout + $stderr, (New-Object System.Text.UTF8Encoding($false)))
    $entries += [pscustomobject]@{
      name = $check.name
      path = 'docs/release/evidence/' + $check.name + '.log'
      command = 'npm.cmd ' + ($check.args -join ' ')
      toolVersion = "node $nodeVersion; npm $npmVersion"
      createdAt = (Get-Date).ToUniversalTime().ToString('o')
      exitCode = $code
      sha256 = (Get-FileHash -Algorithm SHA256 -LiteralPath $log).Hash.ToLowerInvariant()
    }
    Write-Output ($check.name + ' exit=' + $code)
  }
  $fingerprint = (node scripts/evidence-source-fingerprint.mjs).Trim()
} finally { Pop-Location }
$manifest = [pscustomobject]@{ commit=$commit; sourceFingerprint=$fingerprint; entries=$entries }
$json = $manifest | ConvertTo-Json -Depth 6
[System.IO.File]::WriteAllText((Join-Path $root 'docs/release/evidence-manifest.json'), $json + "`n", (New-Object System.Text.UTF8Encoding($false)))
if ($entries | Where-Object { $_.exitCode -ne 0 }) { exit 1 }
