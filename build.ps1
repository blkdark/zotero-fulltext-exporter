param(
    [string]$OutputName = "zotero-fulltext-exporter.xpi"
)

$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot
$DistDir = Join-Path $Root "dist"
if (-not (Test-Path $DistDir)) {
    New-Item -ItemType Directory -Path $DistDir | Out-Null
}
$OutputPath = Join-Path $DistDir $OutputName

if (Test-Path $OutputPath) {
    Remove-Item $OutputPath -Force
}

# Use .NET ZipArchive so internal archive paths always use forward slashes "/"
# as required by Gecko/Zotero even when packaged on Windows.
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$IncludedPaths = @(
    "manifest.json",
    "bootstrap.js",
    "prefs.js",
    "chrome",
    "locale"
)

$ZipStream = [System.IO.File]::Open($OutputPath, [System.IO.FileMode]::Create)
try {
    $Archive = New-Object System.IO.Compression.ZipArchive($ZipStream, [System.IO.Compression.ZipArchiveMode]::Create, $false)
    try {
        foreach ($Rel in $IncludedPaths) {
            $FullPath = Join-Path $Root $Rel
            if (-not (Test-Path $FullPath)) {
                throw "Path not found: $FullPath"
            }
            $Item = Get-Item $FullPath
            if ($Item.PSIsContainer) {
                Get-ChildItem -Path $FullPath -Recurse -File | ForEach-Object {
                    $EntryName = $_.FullName.Substring($Root.Length).TrimStart('\', '/').Replace('\', '/')
                    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($Archive, $_.FullName, $EntryName, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
                }
            } else {
                $EntryName = $Rel.Replace('\', '/')
                [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($Archive, $FullPath, $EntryName, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
            }
        }
    } finally {
        $Archive.Dispose()
    }
} finally {
    $ZipStream.Dispose()
}

Write-Host "XPI built at: $OutputPath" -ForegroundColor Green
