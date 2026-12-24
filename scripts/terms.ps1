# Finds answers that mention steps, thresholds, slopes, elevators, wheelchairs or strollers. Makes no calls.
# Output: data/term-sentences.json (every sentence with a term)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\lib.ps1"
$terms = [ordered]@{
  '계단' = '계단'; '턱' = '턱'; '경사' = '경사'; '엘리베이터' = '엘리베이터|엘레베이터|승강기'
  '휠체어' = '휠체어'; '유아차' = '유아차|유모차'
}
$any = [regex](($terms.Values) -join '|')
# not about access: a restaurant name, terraced fields/villages/lakes, a temple name, halfway up a mountain
$noise = [regex]'계단집|계단식|보경사|중턱'
$out = New-Object 'Collections.Generic.List[object]'
$total = 0; $files = 0; $status = @{}
foreach ($f in Get-ChildItem "$Raw\genrank\answers" -Recurse -Filter *.json) {
  $j = Read-Json $f.FullName; $files++
  foreach ($r in $j.responses) {
    $status["$($r.status)"]++
    if ($r.status -ne 'ok' -or -not $r.response_text) { continue }
    $total++
    if (-not $any.IsMatch($r.response_text)) { continue }
    foreach ($s in [regex]::Split($r.response_text, '(?<=[.!?。])\s+|\r?\n')) {
      if (-not $any.IsMatch($s)) { continue }
      $hit = @($terms.Keys | Where-Object { $s -match $terms[$_] })
      $clean = $noise.Replace($s, ' ')
      $real = @($terms.Keys | Where-Object { $clean -match $terms[$_] })
      $out.Add([pscustomobject]@{ answer = "$($f.Directory.Name)|$($j.question.slug)|$($r.model_id)"; week = $f.Directory.Name
        slug = $j.question.slug; question = $j.question.text; model = $r.model_id; terms = $hit; real = $real; sentence = $s.Trim() })
    }
  }
}
[IO.File]::WriteAllText((Join-Path $Root 'data\term-sentences.json'), (ConvertTo-Json $out.ToArray() -Depth 4), $Utf8)
"files: $files; answers with text: $total; statuses: " + (($status.Keys | ForEach-Object { "$_=$($status[$_])" }) -join ', ')
"answers with any term: $(@($out.answer | Sort-Object -Unique).Count); sentences: $($out.Count)"
$realRows = @($out | Where-Object { $_.real.Count })
"answers after removing noise: $(@($realRows.answer | Sort-Object -Unique).Count)"
"answers naming a wheelchair or stroller: $(@($realRows | Where-Object { $_.real -contains '휠체어' -or $_.real -contains '유아차' } | ForEach-Object answer | Sort-Object -Unique).Count)"
foreach ($k in $terms.Keys) {
  "$k : $(@($out | Where-Object { $_.terms -contains $k } | ForEach-Object answer | Sort-Object -Unique).Count) as written, $(@($realRows | Where-Object { $_.real -contains $k } | ForEach-Object answer | Sort-Object -Unique).Count) after removing noise"
}
