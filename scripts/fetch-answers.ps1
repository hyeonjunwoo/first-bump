# Raw answers of the selected questions for the last four weekly editions.
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\lib.ps1"
$GenRankGapSeconds = 2.3
$slugs = [IO.File]::ReadAllLines("$PSScriptRoot\questions.txt") | Where-Object { $_ -and $_ -notmatch '^#' }
$weeks = '2026-12-20', '2026-12-13', '2026-12-06', '2026-11-29'
"questions: $($slugs.Count)"
foreach ($w in $weeks) {
  foreach ($s in $slugs) {
    try { $null = Get-GenRank "questions/$s/results?language=ko&week=$w" "answers\$w\$s" }
    catch {
      if ("$_" -match 'WEEK_NOT_MEASURED') { "not measured: $w $s"; continue }
      "STOPPED: $_"; exit 1
    }
  }
}
"calls made: $script:Calls"
"files: $(@(Get-ChildItem "$Raw\genrank\answers" -Recurse -Filter *.json).Count)"
($script:LastHeaders -split "`r?`n" | Where-Object { $_ -match '^X-Quota-(Month-)?Remaining' })
