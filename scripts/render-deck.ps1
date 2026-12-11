# Render deck secara bertahap (per rentang) untuk menghindari kegagalan acak Vite,
# lalu gabungkan hasilnya menjadi satu PDF.
param(
  [Parameter(Mandatory = $true)][string]$Entry,
  [Parameter(Mandatory = $true)][string]$Output
)

$ErrorActionPreference = 'Stop'
$ranges = @(
  @{ Name = '1-40'; Value = '1-40' },
  @{ Name = '41-80'; Value = '41-80' },
  @{ Name = '81-119'; Value = '81-119' },
  @{ Name = '120-144'; Value = '120-144' }
)

$stem = [System.IO.Path]::GetFileNameWithoutExtension($Output)
$dir = [System.IO.Path]::GetDirectoryName($Output)
$parts = @()
$maxAttempts = 3

foreach ($range in $ranges) {
  $part = Join-Path $dir "$stem-part-$($range.Name).pdf"
  $attempt = 0
  $ok = $false
  while (-not $ok -and $attempt -lt $maxAttempts) {
    $attempt++
    Write-Host "[render] $($range.Value) percobaan $attempt -> $part"
    npx slidev export $Entry --format pdf --per-slide --wait 1000 --wait-until load --timeout 120000 --range $range.Value --output $part
    if ($LASTEXITCODE -eq 0 -and (Test-Path $part)) {
      $ok = $true
    } else {
      Write-Warning "Rentang $($range.Value) gagal (kode $LASTEXITCODE), ulangi"
      Start-Sleep -Seconds 3
    }
  }
  if (-not $ok) {
    throw "Ekspor rentang $($range.Value) gagal setelah $maxAttempts percobaan"
  }
  $parts += $part
}

python scripts/merge-pdf.py $Output @parts
if ($LASTEXITCODE -ne 0) { throw "Penggabungan PDF gagal" }

foreach ($part in $parts) { Remove-Item $part -Force -ErrorAction SilentlyContinue }
Write-Host "[render] selesai -> $Output"
