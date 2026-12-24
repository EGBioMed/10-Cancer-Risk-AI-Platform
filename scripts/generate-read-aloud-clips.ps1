# Asks for the Azure Speech region and key, then regenerates the clips.
# The key is not shown, not saved, and is cleared when this ends.
$ErrorActionPreference = "Stop"
$region = (Read-Host "Azure Speech region (example: eastasia)").Trim().ToLower()
$secure = Read-Host "Azure Speech key (paid tier S0; typing is hidden)" -AsSecureString
$exitCode = 1
try {
  $env:AZURE_SPEECH_REGION = $region
  $env:AZURE_SPEECH_KEY = (New-Object System.Net.NetworkCredential("", $secure)).Password.Trim()
  node (Join-Path $PSScriptRoot "generate-read-aloud-clips.js")
  $exitCode = $LASTEXITCODE
} finally {
  Remove-Item Env:AZURE_SPEECH_KEY, Env:AZURE_SPEECH_REGION -ErrorAction SilentlyContinue
}
exit $exitCode
