# Phone numbers and hours (detailIntro2) for places with 3+ records that the latest week's answers name.
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\lib.ps1"
$week = '2026-12-20'
$m = Read-Json "$Root\data\matches.json"
$rows = Read-Json "$Root\data\overlap.json"
$ids = @{}
foreach ($f in Get-ChildItem "$Raw\genrank\answers\$week" -Filter *.json) {
  foreach ($r in (Read-Json $f.FullName).responses) { foreach ($e in @($r.entities)) { if ($e.id) { $ids[$e.id] = 1 } } }
}
$named = @{}
foreach ($x in $m) { if ($x.kind -eq 'sure' -and $ids.ContainsKey($x.entity_id)) { $named["$($x.candidates[0].id)"] = 1 } }
$todo = @($rows | Where-Object { $_.filled -ge 3 -and $named.ContainsKey("$($_.id)") })
"places: $($todo.Count)"
$n = 0
foreach ($p in $todo) {
  for ($try = 1; ; $try++) {
    try { $null = Get-Tour 'detailIntro2' @{ contentId = $p.id; contentTypeId = $p.type } "intro\$($p.id)"; $n++; break }
    catch { if ("$_" -match 'HTTP 000' -and $try -le 3) { Start-Sleep 3; continue }; "STOPPED after $n : $_"; exit 1 }
  }
  Start-Sleep -Milliseconds 200
}
"stored: $n"
