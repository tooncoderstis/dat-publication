# Build & push image dari PC lokal. JANGAN jalankan di server.
param(
  [string]$Image = "ghcr.io/tooncoderstis/dat-publication",
  [string]$Tag = ""
)

$ErrorActionPreference = "Stop"

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw "Docker tidak ditemukan. Nyalakan Docker Desktop."
}

docker info *> $null
if ($LASTEXITCODE -ne 0) {
  throw "Docker daemon tidak berjalan."
}

if ([string]::IsNullOrWhiteSpace($Tag)) {
  $sha = ""
  try { $sha = (git rev-parse --short HEAD 2>$null).Trim() } catch { }
  if ([string]::IsNullOrWhiteSpace($sha)) {
    $Tag = Get-Date -Format "yyyyMMdd-HHmm"
  } else {
    $Tag = $sha
  }
}

Write-Host "Build $Image`:$Tag (linux/amd64)..." -ForegroundColor Cyan
docker build --platform linux/amd64 -t "${Image}:${Tag}" -t "${Image}:latest" .
if ($LASTEXITCODE -ne 0) { throw "Build gagal." }

Write-Host "Push image..." -ForegroundColor Cyan
docker push "${Image}:${Tag}"
if ($LASTEXITCODE -ne 0) { throw "Push tag gagal." }
docker push "${Image}:latest"
if ($LASTEXITCODE -ne 0) { throw "Push latest gagal." }

$digest = docker image inspect "${Image}:${Tag}" --format "{{index .RepoDigests 0}}"
Write-Host "Selesai: $digest" -ForegroundColor Green
Write-Host "Catat tag $Tag di STATUS.md setelah deploy."
