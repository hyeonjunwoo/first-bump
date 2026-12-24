# Joins matches, hand review and accessibility records. Makes no calls.
# Output: data/overlap.json (one row per barrier-free place) and a printed summary.
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\lib.ps1"
$m = [IO.File]::ReadAllText((Join-Path $Root 'data\matches.json'), $Utf8) | ConvertFrom-Json
$review = @{}   # name|reason : sure pairs that a person reading them would doubt
foreach ($l in [IO.File]::ReadAllLines("$PSScriptRoot\review.txt", $Utf8)) {
  if ($l -and $l -notmatch '^#') { $p = $l -split '\|', 2; $review[$p[0]] = $p[1] }
}
$seg = [ordered]@{ parking = '주차장'; exit = '입구'; elevator = '엘리베이터'; restroom = '화장실' }
$sure = @{}; $amb = @(); $missing = @()
foreach ($r in $m) {
  if ($r.kind -eq 'sure' -and $review.ContainsKey($r.entity)) { $r.kind = 'ambiguous'; $r.why = $review[$r.entity] }
  if ($r.kind -ne 'sure') { $amb += $r; continue }
  $c = $r.candidates[0]
  if (-not $sure.ContainsKey($c.id)) {
    $f = "$Raw\tour\detail\$($c.id).json"
    if (-not (Test-Path $f)) { $missing += $c.id; continue }
    $d = @((Read-Json $f).response.body.items.item)[0]
    $row = [ordered]@{ id = $c.id; title = $c.title; type = $c.type; addr = $c.addr; names = @(); answers = 0 }
    $n = 0
    foreach ($k in $seg.Keys) {
      $v = if ($d) { "$($d.$k)".Trim() } else { '' }
      $row[$k] = $v; if ($v) { $n++ }
    }
    $row.filled = $n
    $sure[$c.id] = $row
  }
  $sure[$c.id].names += $r.entity
  $sure[$c.id].answers += $r.answers
}
$rows = @($sure.Values | ForEach-Object { [pscustomobject]$_ } | Sort-Object @{ e = 'filled'; Descending = $true }, @{ e = 'answers'; Descending = $true })
[IO.File]::WriteAllText((Join-Path $Root 'data\overlap.json'), (ConvertTo-Json $rows -Depth 4), $Utf8)
[IO.File]::WriteAllText((Join-Path $Root 'data\ambiguous.json'), (ConvertTo-Json $amb -Depth 5), $Utf8)
"sure places: $($rows.Count); ambiguous names: $($amb.Count); sure without a stored record: $($missing.Count)"
foreach ($k in $seg.Keys) {
  $have = @($rows | Where-Object { $_.$k })
  "$($seg[$k]) filled: $($have.Count); of those saying none/not possible: $(@($have | Where-Object { $_.$k -match '없음|불가|어려움' }).Count)"
}
foreach ($n in 4..0) { "$n of 4 filled: $(@($rows | Where-Object filled -eq $n).Count)" }
"3 or more: $(@($rows | Where-Object filled -ge 3).Count)"
