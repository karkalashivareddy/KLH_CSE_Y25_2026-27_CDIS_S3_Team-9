[CmdletBinding()]
param([string]$BaseUrl = 'http://127.0.0.1:5173')
$ErrorActionPreference = 'Stop'
$api = "$($BaseUrl.TrimEnd('/'))/api/v1"
$categories = Invoke-RestMethod "$api/categories"
if ($categories.id -contains '60000000-0000-4000-8000-000000000002') {
    throw 'Legacy test department is publicly visible.'
}
$fixture = Invoke-RestMethod "$api/products?q=E2E-FIXTURE-001&size=1"
if ($fixture.totalElements -ne 0) { throw 'Legacy test SKU is searchable.' }
try {
    Invoke-RestMethod "$api/products/60000000-0000-4000-8000-000000000003" | Out-Null
    throw 'Archived test SKU remains directly accessible.'
} catch {
    if ([int]$_.Exception.Response.StatusCode -ne 404) { throw }
}
$catalog = Invoke-RestMethod "$api/products?size=1"
if ($catalog.totalElements -lt 1) { throw 'No published merchandise available.' }
"PASS: $($catalog.totalElements) products, $($categories.Count) departments. Fixture absent from category, search and detail endpoints."
