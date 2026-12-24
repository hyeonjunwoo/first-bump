# Compares place names in the answers with the barrier-free list. Reads data/raw only, makes no calls.
# Output: data/matches.json, one row per named place that has at least one candidate.
#   sure      = same name after normalising, one candidate, no region conflict
#   ambiguous = several candidates of that name, a region conflict, or only a partial name match
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\lib.ps1"
$sw = [Diagnostics.Stopwatch]::StartNew()

function Get-Norm([string]$s) {
  $s = $s -replace '\([^)]*\)|\[[^\]]*\]', ''
  ($s -replace '[^\p{L}\p{Nd}]', '').ToLowerInvariant()
}

# --- barrier-free list: sights 12, culture 14, leisure 28, shopping 38 (no food 39, lodging 32, festivals 15)
$tour = foreach ($p in 1..16) { (Read-Json "$Raw\tour\list_p$p.json").response.body.items.item }
$tour = @($tour | Where-Object { $_.contenttypeid -in '12', '14', '28', '38' })

# --- region words, taken from the addresses themselves
$short = @{ '충청북도'='충북'; '충청남도'='충남'; '전라남도'='전남'; '전라북도'='전북'; '전북특별자치도'='전북'; '경상북도'='경북'; '경상남도'='경남' }
$regions = New-Object 'Collections.Generic.HashSet[string]'
foreach ($t in $tour) {
  $w = $t.addr1 -split '\s+'
  if ($w.Count -lt 2) { continue }
  $sido = $w[0]
  [void]$regions.Add($sido)
  if ($short[$sido]) { [void]$regions.Add($short[$sido]) }
  $b = $sido -replace '(특별자치도|특별자치시|특별시|광역시|도)$', ''
  if ($b.Length -ge 2) { [void]$regions.Add($b) }
  foreach ($x in $w[1..([Math]::Min(2, $w.Count - 1))]) {
    if ($x -match '^\p{IsHangulSyllables}{2,}[시군구]$') {
      [void]$regions.Add($x)
      $c = $x.Substring(0, $x.Length - 1)
      if ($c.Length -ge 2) { [void]$regions.Add($c) }
    }
  }
}

# Splits leading region words off a name: "경주 대릉원" -> 경주 + 대릉원
function Split-Region([string]$name) {
  $w = @(($name -replace '\([^)]*\)|\[[^\]]*\]', ' ').Trim() -split '\s+')
  $r = @()
  while ($w.Count -gt 1 -and $regions.Contains($w[0])) { $r += $w[0]; $w = @($w[1..($w.Count - 1)]) }
  [pscustomobject]@{ Regions = $r; Core = Get-Norm ($w -join '') }
}
function Get-Variants([string]$n) {
  $v = @($n)
  if ($n -match '해수욕장$') { $v += $n -replace '해수욕장$', '해변' }
  elseif ($n -match '해변$') { $v += $n -replace '해변$', '해수욕장' }
  $v
}

$index = @{}
$sb = New-Object Text.StringBuilder
$offsets = New-Object 'Collections.Generic.List[int]'
foreach ($t in $tour) {
  $full = Get-Norm $t.title
  $core = (Split-Region $t.title).Core
  foreach ($k in @($full, $core | Select-Object -Unique)) {
    if ($k.Length -lt 2) { continue }
    if (-not $index.ContainsKey($k)) { $index[$k] = New-Object 'Collections.Generic.List[object]' }
    $index[$k].Add($t)
  }
  $offsets.Add($sb.Length)
  [void]$sb.Append($full).Append("`n")
}
$blob = $sb.ToString()

# --- places named in the answers
$ents = @{}
$answers = 0
foreach ($f in Get-ChildItem "$Raw\genrank\answers" -Recurse -Filter *.json) {
  $j = Read-Json $f.FullName
  foreach ($r in $j.responses) {
    if ($r.status -ne 'ok' -or -not $r.response_text) { continue }
    $answers++
    foreach ($e in @($r.entities)) {
      if (-not $e.id) { continue }
      if (-not $ents.ContainsKey($e.id)) { $ents[$e.id] = [pscustomobject]@{ id = $e.id; name = $e.name; answers = 0; q = @{} } }
      $ents[$e.id].answers++
      $ents[$e.id].q[$j.question.slug] = 1
    }
  }
}

$rows = foreach ($e in $ents.Values) {
  $sp = Split-Region $e.name
  $full = Get-Norm $e.name
  if ($regions.Contains($e.name) -or $regions.Contains($full)) { continue }   # a city or province, not a place
  $hit = @{}
  foreach ($k in @(@(Get-Variants $full) + @(Get-Variants $sp.Core) | Select-Object -Unique)) {
    if ($k.Length -ge 2 -and $index.ContainsKey($k)) { foreach ($t in $index[$k]) { $hit[$t.contentid] = $t } }
  }
  $kind = 'sure'; $why = 'same name'
  $c = @($hit.Values)
  if ($c.Count) {
    if ($sp.Regions.Count) {
      $ok = @($c | Where-Object { $a = $_.addr1; -not ($sp.Regions | Where-Object { $a -notlike "*$_*" }) })
      if ($ok.Count) { $c = $ok } else { $kind = 'ambiguous'; $why = 'region differs' }
    }
    if ($kind -eq 'sure' -and $c.Count -gt 1) { $kind = 'ambiguous'; $why = "same name x$($c.Count)" }
  } elseif ($sp.Core.Length -ge 3) {
    $kind = 'ambiguous'; $why = 'partial name'
    $pos = 0; $seen = @{}
    while ($seen.Count -lt 6 -and ($pos = $blob.IndexOf($sp.Core, $pos, [StringComparison]::Ordinal)) -ge 0) {
      $i = $offsets.BinarySearch($pos); if ($i -lt 0) { $i = (-bnot $i) - 1 }
      $seen[$i] = $tour[$i]; $pos++
    }
    $c = @($seen.Values)
    if (-not $c.Count) {   # a list name inside the answer's name, longest first
      $n = $sp.Core
      :outer for ($len = $n.Length - 1; $len -ge 4; $len--) {
        for ($i = 0; $i + $len -le $n.Length; $i++) {
          $k = $n.Substring($i, $len)
          if ($index.ContainsKey($k)) { $c = @($index[$k]); $why = 'list name inside'; break outer }
        }
      }
    }
  }
  if (-not $c.Count) { continue }
  [pscustomobject]@{
    entity = $e.name; entity_id = $e.id; answers = $e.answers; questions = $e.q.Count; kind = $kind; why = $why
    candidates = @($c | ForEach-Object { [pscustomobject]@{ id = $_.contentid; type = $_.contenttypeid; title = $_.title; addr = $_.addr1 } })
  }
}
$rows = @($rows | Sort-Object @{ e = 'answers'; Descending = $true }, entity)
[IO.File]::WriteAllText((Join-Path $Root 'data\matches.json'), (ConvertTo-Json $rows -Depth 5), $Utf8)
"answers read: $answers; places named: $($ents.Count); regions known: $($regions.Count); list rows used: $($tour.Count)"
$rows | Group-Object kind, why | Sort-Object Count -Descending | ForEach-Object { "$($_.Name): $($_.Count)" }
"seconds: $([int]$sw.Elapsed.TotalSeconds)"
