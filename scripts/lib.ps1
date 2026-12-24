# Shared helpers. Keys are read from .env.local only and never printed.
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$Root = Split-Path $PSScriptRoot -Parent
$Raw = Join-Path $Root 'data\raw'
$Utf8 = New-Object Text.UTF8Encoding($false)
$EnvMap = @{}
foreach ($line in [IO.File]::ReadAllLines((Join-Path $Root '.env.local'))) {
  if ($line -match '^\s*(\w+)\s*=\s*(.+?)\s*$') { $EnvMap[$matches[1]] = $matches[2].Trim('"', "'") }
}
$script:LastGenRank = [DateTime]::MinValue
$script:Calls = 0
$GenRankGapSeconds = 6.5   # 10 a minute until the headers show a higher limit

function Hide-Key([string]$text) {
  foreach ($v in $EnvMap.Values) { if ($v) { $text = $text.Replace($v, '<hidden>').Replace([uri]::EscapeDataString($v), '<hidden>') } }
  $text
}

function Read-Json([string]$file) { [IO.File]::ReadAllText($file, $Utf8) | ConvertFrom-Json }

# Runs curl with the URL and headers in a config on stdin, so no key appears in a process list.
function Invoke-Curl([string]$url, [string]$auth, [string]$out, [string]$hdr) {
  $cfg = "url = `"$url`"`n"
  if ($auth) { $cfg += "header = `"Authorization: Bearer $auth`"`n" }
  $code = $cfg | & curl.exe -sS --max-time 90 -K - -o $out -D $hdr -w '%{http_code}'
  "$code"
}

# GET a GenRank path into data/raw/genrank/<name>.json; returns the file. Throws on failure.
function Get-GenRank([string]$path, [string]$name) {
  $file = Join-Path $Raw "genrank\$name.json"
  if (Test-Path $file) { return $file }
  New-Item -ItemType Directory -Force (Split-Path $file) | Out-Null
  $wait = $GenRankGapSeconds - ([DateTime]::Now - $script:LastGenRank).TotalSeconds
  if ($wait -gt 0) { Start-Sleep -Milliseconds ([int]($wait * 1000)) }
  $script:LastGenRank = [DateTime]::Now
  $script:Calls++
  $code = Invoke-Curl "https://www.genrank.com/api/v2/$path" $EnvMap.GENRANK_API_KEY "$file.tmp" "$file.hdr"
  $script:LastHeaders = if (Test-Path "$file.hdr") { [IO.File]::ReadAllText("$file.hdr") } else { '' }
  Remove-Item "$file.hdr" -ErrorAction SilentlyContinue
  if ($code -ne '200') {
    $body = if (Test-Path "$file.tmp") { [IO.File]::ReadAllText("$file.tmp", $Utf8) } else { '' }
    Remove-Item "$file.tmp" -ErrorAction SilentlyContinue
    throw (Hide-Key "GenRank HTTP $code for $path : $($body.Substring(0, [Math]::Min(500, $body.Length)))")
  }
  Move-Item "$file.tmp" $file
  $file
}

# GET a KorWithService2 operation into data/raw/tour/<name>.json; returns the file. Throws on failure.
function Get-Tour([string]$op, [hashtable]$query, [string]$name) {
  $file = Join-Path $Raw "tour\$name.json"
  if (Test-Path $file) { return $file }
  New-Item -ItemType Directory -Force (Split-Path $file) | Out-Null
  $q = "serviceKey=$([uri]::EscapeDataString($EnvMap.TOUR_API_KEY))&MobileOS=ETC&MobileApp=WebApp&_type=json"
  foreach ($k in $query.Keys) { $q += "&$k=$([uri]::EscapeDataString([string]$query[$k]))" }
  $script:Calls++
  $code = Invoke-Curl "https://apis.data.go.kr/B551011/KorWithService2/$($op)?$q" '' "$file.tmp" "$file.hdr"
  Remove-Item "$file.hdr" -ErrorAction SilentlyContinue
  $body = if (Test-Path "$file.tmp") { [IO.File]::ReadAllText("$file.tmp", $Utf8) } else { '' }
  if ($code -ne '200' -or $body -notmatch '"resultCode"\s*:\s*"0000"') {
    Remove-Item "$file.tmp" -ErrorAction SilentlyContinue
    throw (Hide-Key "Tour HTTP $code for $op : $($body.Substring(0, [Math]::Min(500, $body.Length)))")
  }
  Move-Item "$file.tmp" $file
  Start-Sleep -Milliseconds 150
  $file
}
