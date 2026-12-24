# Accessibility record (detailWithTour2) of every candidate in data/matches.json that is not stored yet.
# One request at a time, spaced by GapMs. Sure matches first. Stops at the first refusal, so no quota is wasted.
param([int]$Max = 400, [int]$GapMs = 500, [switch]$SureOnly)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\lib.ps1"
$dir = Join-Path $Raw 'tour\detail'
$m = [IO.File]::ReadAllText((Join-Path $Root 'data\matches.json'), $Utf8) | ConvertFrom-Json
$ordered = @($m | Where-Object { $_.kind -eq 'sure' })
if (-not $SureOnly) { $ordered += @($m | Where-Object { $_.kind -ne 'sure' }) }
$ids = @($ordered | ForEach-Object { $_.candidates } | ForEach-Object { $_.id } | Select-Object -Unique | Where-Object { -not (Test-Path "$dir\$_.json") })
"to fetch: $($ids.Count), this run at most $Max"
$n = 0
foreach ($id in ($ids | Select-Object -First $Max)) {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  for ($try = 1; ; $try++) {
    try { $null = Get-Tour 'detailWithTour2' @{ contentId = $id } "detail\$id"; $n++; break }
    catch {
      # HTTP 000 = the server dropped the connection; anything else (a refusal) stops the run
      if ("$_" -match 'HTTP 000' -and $try -le 3) { "connection dropped at $id, retry $try"; Start-Sleep 3; continue }
      "STOPPED after $n : $_"; exit 1
    }
  }
  $left = $GapMs - $sw.ElapsedMilliseconds
  if ($left -gt 0) { Start-Sleep -Milliseconds $left }
}
"stored: $n"
