param(
  [ValidateSet('Customers', 'Categories', 'ProductMedia', 'Analytics', 'Screenshots', 'All')]
  [string]$Task = 'All',
  [string]$BaseUrl = 'http://127.0.0.1:15180'
)

$ErrorActionPreference = 'Stop'
$target = [Uri]$BaseUrl
if (-not $target.IsLoopback -or $target.Scheme -ne 'http') {
  throw 'Authenticated review credentials are restricted to the local HTTP review application.'
}

$webRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\apps\web'))
$checks = @{
  Customers = 'scripts/verify-live-admin-customers.mjs'
  Categories = 'scripts/verify-live-category-hierarchy.mjs'
  ProductMedia = 'scripts/verify-live-product-media.mjs'
  Analytics = 'scripts/verify-live-admin-analytics.mjs'
  Screenshots = 'scripts/capture-authenticated-review.mjs'
}
$selected = if ($Task -eq 'All') { @('Customers', 'Categories', 'ProductMedia', 'Analytics') } else { @($Task) }

$email = Read-Host 'Authorized isolated administrator email'
if ([string]::IsNullOrWhiteSpace($email)) { throw 'An administrator email is required.' }
$securePassword = Read-Host 'Authorized isolated administrator password' -AsSecureString
$passwordPointer = [IntPtr]::Zero
$plainPassword = $null
$previousEmail = $env:E2E_ADMIN_EMAIL
$previousPassword = $env:E2E_ADMIN_PASSWORD
$previousUrl = $env:E2E_WEB_URL
$previousCustomerEmail = $env:E2E_CUSTOMER_EMAIL
$previousCustomerPassword = $env:E2E_CUSTOMER_PASSWORD
$exitCode = 0
$locationPushed = $false
$customerSecurePassword = $null
$customerPasswordPointer = [IntPtr]::Zero
$customerPlainPassword = $null

try {
  $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
  $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)

  if ($Task -eq 'Screenshots') {
    $customerEmail = Read-Host 'Authorized isolated customer email'
    if ([string]::IsNullOrWhiteSpace($customerEmail)) { throw 'A customer email is required for authenticated customer screenshots.' }
    $customerSecurePassword = Read-Host 'Authorized isolated customer password' -AsSecureString
    $customerPasswordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($customerSecurePassword)
    $customerPlainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($customerPasswordPointer)
    $env:E2E_CUSTOMER_EMAIL = $customerEmail
    $env:E2E_CUSTOMER_PASSWORD = $customerPlainPassword
  }

  # Child processes inherit these process-scoped values. They are never placed in
  # command arguments, written to files, or emitted by this launcher.
  $env:E2E_ADMIN_EMAIL = $email
  $env:E2E_ADMIN_PASSWORD = $plainPassword
  $env:E2E_WEB_URL = $BaseUrl.TrimEnd('/')
  Push-Location $webRoot
  $locationPushed = $true

  foreach ($name in $selected) {
    Write-Host "Running authenticated $name verification against $BaseUrl"
    & node $checks[$name]
    if ($LASTEXITCODE -ne 0) {
      $exitCode = $LASTEXITCODE
      break
    }
  }
}
finally {
  $env:E2E_ADMIN_EMAIL = $previousEmail
  $env:E2E_ADMIN_PASSWORD = $previousPassword
  $env:E2E_WEB_URL = $previousUrl
  $env:E2E_CUSTOMER_EMAIL = $previousCustomerEmail
  $env:E2E_CUSTOMER_PASSWORD = $previousCustomerPassword
  if ($locationPushed) { Pop-Location }
  $plainPassword = $null
  $customerPlainPassword = $null
  if ($passwordPointer -ne [IntPtr]::Zero) {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
  }
  if ($customerPasswordPointer -ne [IntPtr]::Zero) {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($customerPasswordPointer)
  }
  if ($securePassword) { $securePassword.Dispose() }
  if ($customerSecurePassword) { $customerSecurePassword.Dispose() }
}

exit $exitCode
