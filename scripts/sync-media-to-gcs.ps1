<#
.SYNOPSIS
  Synchroniseert media naar de publieke bucket gs://vera-valeur-media.

.DESCRIPTION
  Alle zware beeld- en videobestanden van de webshop staan in Google Cloud
  Storage (project MNRV / mnrv-485420, europe-west4) en niet meer in `public/`.
  De webshop verwijst ernaar via lib/media.ts.

  Mapstructuur in de bucket (gelijk aan de oude paden onder public/):
    images/  heroes/  corporate/  video/

  Gebruik dit script om nieuwe of gewijzigde media te uploaden. Leg de bestanden
  in een lokale map met diezelfde submappen en geef die map op met -SourceDir.

.EXAMPLE
  pwsh scripts/sync-media-to-gcs.ps1 -SourceDir "D:\vera-valeur-media"

.EXAMPLE
  # Alleen de heroes bijwerken:
  pwsh scripts/sync-media-to-gcs.ps1 -SourceDir "D:\vv" -Folders heroes

.NOTES
  -DeleteRemoved verwijdert bucket-objecten die lokaal niet bestaan. Laat dit
  uit tenzij de bronmap de volledige set media bevat.
#>
param(
  [Parameter(Mandatory = $true)]
  [string]$SourceDir,

  [string[]]$Folders = @("images", "heroes", "corporate", "video"),
  [string]$BucketName = "vera-valeur-media",
  [string]$Project = "mnrv-485420",
  [string]$Account = "mnrvera@gmail.com",
  [string]$Location = "europe-west4",
  [switch]$DeleteRemoved
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path -LiteralPath $SourceDir)) {
  throw "Bronmap bestaat niet: $SourceDir"
}

Write-Host "Bucket  : gs://$BucketName"
Write-Host "Project : $Project ($Location)"
Write-Host "Bron    : $SourceDir"
Write-Host ""

# ── 1. Bucket aanwezig? ──────────────────────────────────────────────────────
$ErrorActionPreference = "Continue"
gcloud storage buckets describe "gs://$BucketName" --project $Project --account $Account 2>$null | Out-Null
$exists = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = "Stop"

if (-not $exists) {
  Write-Host "Bucket aanmaken..."
  gcloud storage buckets create "gs://$BucketName" `
    --project $Project `
    --account $Account `
    --location $Location `
    --uniform-bucket-level-access `
    --default-storage-class=STANDARD
  if ($LASTEXITCODE -ne 0) { throw "Aanmaken van gs://$BucketName is mislukt" }

  Write-Host "Publieke leesrechten instellen..."
  gcloud storage buckets add-iam-policy-binding "gs://$BucketName" `
    --member="allUsers" `
    --role="roles/storage.objectViewer" `
    --project $Project `
    --account $Account | Out-Null

  Write-Host "CORS instellen..."
  $CorsFile = Join-Path $env:TEMP "vv-gcs-cors.json"
  @'
[
  {
    "origin": ["*"],
    "method": ["GET", "HEAD"],
    "responseHeader": ["Content-Type", "Cache-Control", "ETag", "Content-Length"],
    "maxAgeSeconds": 3600
  }
]
'@ | Set-Content -LiteralPath $CorsFile -Encoding utf8

  gcloud storage buckets update "gs://$BucketName" `
    --cors-file="$CorsFile" `
    --project $Project `
    --account $Account | Out-Null
  Remove-Item -LiteralPath $CorsFile -ErrorAction SilentlyContinue
}

# ── 2. Mappen synchroniseren ─────────────────────────────────────────────────
$uploaded = 0
foreach ($Folder in $Folders) {
  $LocalPath = Join-Path $SourceDir $Folder
  if (-not (Test-Path -LiteralPath $LocalPath)) {
    Write-Host "Overslaan (niet aanwezig): $Folder"
    continue
  }

  $Files = Get-ChildItem -LiteralPath $LocalPath -Recurse -File |
    Where-Object { $_.Extension -ne ".zip" -and $_.Name -ne "desktop.ini" }
  if ($Files.Count -eq 0) {
    Write-Host "Overslaan (leeg): $Folder"
    continue
  }

  Write-Host "Sync $Folder ($($Files.Count) bestanden) -> gs://$BucketName/$Folder/ ..."
  $rsyncArgs = @(
    "storage", "rsync", $LocalPath, "gs://$BucketName/$Folder",
    "--recursive",
    "--exclude=.*(\.zip|desktop\.ini)$",
    "--cache-control=public, max-age=31536000, immutable",
    "--project", $Project,
    "--account", $Account
  )
  if ($DeleteRemoved) { $rsyncArgs += "--delete-unmatched-destination-objects" }

  & gcloud @rsyncArgs
  if ($LASTEXITCODE -ne 0) { throw "Sync van $Folder is mislukt" }
  $uploaded += $Files.Count
}

Write-Host ""
Write-Host "Klaar. $uploaded bestanden gesynchroniseerd."
Write-Host "Publieke basis-URL: https://storage.googleapis.com/$BucketName"
Write-Host "Zet NEXT_PUBLIC_MEDIA_BASE_URL alleen als je een andere bucket/CDN gebruikt."
