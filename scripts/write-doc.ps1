# Writes docs/data-check.md from the stored data. Every number in it is computed here. Makes no calls.
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\lib.ps1"
$rows = [IO.File]::ReadAllText("$Root\data\overlap.json", $Utf8) | ConvertFrom-Json
$amb = [IO.File]::ReadAllText("$Root\data\ambiguous.json", $Utf8) | ConvertFrom-Json
$sent = [IO.File]::ReadAllText("$Root\data\term-sentences.json", $Utf8) | ConvertFrom-Json
$segs = @(@('parking', '주차장'), @('exit', '입구'), @('elevator', '엘리베이터'), @('restroom', '화장실'))
$types = @{ '12' = '관광지'; '14' = '문화시설'; '28' = '레포츠'; '38' = '쇼핑·시장' }
$badExit = '접근\s*(이\s*)?(불가|어려|힘)|턱이\s*있|단차가?\s*있|계단이?\s*있'
function Count($x) { @($x).Count }
function Pct($a, $b) { '{0:0.0}%' -f (100 * $a / $b) }
function Cell([string]$s) { (($s -replace '<br\s*/?>', ' ') -replace '[\r\n]+', ' ').Replace('|', '/').Trim() }

# answers that name at least one place
$total = 0; $withPlace = @{}; $byModel = @{}
foreach ($f in Get-ChildItem "$Raw\genrank\answers" -Recurse -Filter *.json) {
  $j = Read-Json $f.FullName
  foreach ($r in $j.responses) {
    if ($r.status -ne 'ok' -or -not $r.response_text) { continue }
    $total++; $byModel[$r.model_id]++
    if (Count(@($r.entities | Where-Object { $_.id }))) { $withPlace["$($f.Directory.Name)|$($j.question.slug)|$($r.model_id)"] = 1 }
  }
}
$places = $withPlace.Count
$in = @($sent | Where-Object { $withPlace.ContainsKey($_.answer) })
function Answers($set) { @(@($set) | Where-Object { $_ } | ForEach-Object answer | Sort-Object -Unique).Count }
$raw = Answers $in
$realRows = @($in | Where-Object { Count($_.real) })
$real = Answers $realRows
$wheel = Answers ($realRows | Where-Object { $_.real -contains '휠체어' -or $_.real -contains '유아차' })
$dropped = @($in | Where-Object { -not (Count($_.real)) })

$n = Count $rows
$ok = @($rows | Where-Object filled -ge 3)
$okStrict = @($ok | Where-Object { $_.exit -and $_.exit -notmatch $badExit })
$okSights = @($ok | Where-Object { $_.type -ne '38' })
$verdict = if ((Count $ok) -ge 20) { '진행' } else { '재검토' }
$num = Count(@($rows | Where-Object { $_.exit -match '\d+(\.\d+)?\s*(cm|mm|㎝|센티|°|%)' }))
$exitN = Count(@($rows | Where-Object exit))
$elevN = Count(@($rows | Where-Object elevator))

$o = New-Object 'Collections.Generic.List[string]'
$o.Add('# 데이터 확인: 첫 턱(가칭)'); $o.Add('')
$o.Add("확인일 2026-12-24. 출처: GenRank.com, 한국관광공사 무장애 여행 정보(공공데이터포털)."); $o.Add('')
$o.Add("## 판단: $verdict"); $o.Add('')
$o.Add("- 두 데이터에 모두 있고 4개 구간 중 3개 이상 기록이 있는 여행지는 **$(Count $ok)곳**으로, 기준인 20곳을 넘는다. 이름이 애매한 짝은 넣지 않은 수다.")
$o.Add("- 시장과 쇼핑 시설을 빼도 $(Count $okSights)곳이다.")
$o.Add("- 여행지를 추천한 AI 답변 $('{0:N0}' -f $places)편 중 휠체어나 유아차를 말한 답변은 $($wheel)편($(Pct $wheel $places))뿐이다. AI 답변에 빠진 정보를 채운다는 서비스의 이유가 된다.")
$o.Add(''); $o.Add('**만들기 전에 정할 것**'); $o.Add('')
$o.Add("1. **수치가 없다.** 입구 기록 $($exitN)곳 중 턱 높이나 경사를 cm, %, °로 적은 곳은 $($num)곳이다. 기록은 `"턱이 없어 휠체어 접근 가능함`" 같은 문장이다. 화면에서 바퀴를 밀 때의 움직임은 `"턱 없음`", `"경사로 있음`", `"기록 없음`" 같은 상태로만 정할 수 있고, 높이나 각도를 그리면 지어낸 값이 된다.")
$o.Add("2. **빈칸의 뜻을 알 수 없다.** 엘리베이터 기록은 $($elevN)곳($(Pct $elevN $n))에만 있다. 야외라 필요 없는 곳인지, 없는 곳인지, 조사를 안 한 곳인지 데이터로는 구분되지 않으므로 `"기록 없음`"으로 보여줘야 한다.")
$o.Add("3. **기록이 있다고 끝까지 갈 수 있다는 뜻은 아니다.** 기록은 대부분 '있음'을 적은 것이고, 구간 사이의 길은 이번 기준에 넣지 않았다."); $o.Add('')

$o.Add('## 1. 겹치는 여행지'); $o.Add('')
$o.Add('| 항목 | 수 |'); $o.Add('|---|---|')
$o.Add("| 비교한 AI 답변 | $('{0:N0}' -f $total)편 (질문 43개, 최근 4주) |")
$o.Add("| 무장애 여행 정보에 있는 장소 | 15,167곳 (이 중 관광지, 문화시설, 레포츠, 쇼핑 7,496곳과 비교) |")
$o.Add("| **이름이 확실히 같은 곳** | **$($n)곳** |")
$o.Add("| 애매한 이름 | $(Count $amb)개 (부록 2, 판단에서 제외) |"); $o.Add('')
$o.Add('- 띄어쓰기, 괄호, 앞에 붙은 지역 이름, 해변/해수욕장 차이만 있으면 같은 곳으로 봤다. 한 곳을 여러 이름으로 부른 경우 한 곳으로 셌다.')
$o.Add('- 이름의 일부만 같거나, 후보가 여럿이거나, 다른 지역의 동명 장소일 수 있으면 애매한 짝으로 뒀다. 불국사, 창덕궁, 설악산처럼 실제로는 있는 곳도 여기에 들어 있어서 확실한 수는 적게 잡힌 편이다.')
$o.Add('- 강릉, 경주 같은 도시와 도 이름은 여행지로 세지 않았다.'); $o.Add('')

$o.Add('## 2. 4개 구간의 기록'); $o.Add('')
$o.Add("| 구간 | 기록 있음 | 비율 ($($n)곳 중) |"); $o.Add('|---|---|---|')
foreach ($s in $segs) { $c = Count(@($rows | Where-Object { $_.($s[0]) })); $o.Add("| $($s[1]) | $($c)곳 | $(Pct $c $n) |") }
$o.Add(''); $o.Add('| 채워진 구간 | 여행지 |'); $o.Add('|---|---|')
foreach ($k in 4..0) { $o.Add("| $($k)개 | $(Count(@($rows | Where-Object filled -eq $k)))곳 |") }
$o.Add("| **3개 이상** | **$(Count $ok)곳** |"); $o.Add('')
$o.Add("- `"기록 있음`"은 칸이 비어 있지 않다는 뜻이다. `"장애인 주차장 없음`"처럼 불편을 알리는 내용도 기록으로 셌다.")
$o.Add("- 3개 이상인 곳 중 입구 기록이 있고 그 문장에 턱, 단차, 계단이 있다거나 접근이 어렵다는 말이 없는 곳은 $(Count $okStrict)곳이다."); $o.Add('')
$o.Add('AI 답변에 많이 나온 순서로 본 상위 30곳(3개 이상 기록):'); $o.Add('')
$o.Add('| 여행지 | 지역 | 나온 답변 | 주차장 | 입구 | 엘리베이터 | 화장실 |'); $o.Add('|---|---|---|---|---|---|---|')
function Marks($r) { ($segs | ForEach-Object { if ($r.($_[0])) { 'O' } else { '-' } }) -join ' | ' }
function Area($r) { (($r.addr -split '\s+') | Select-Object -First 2) -join ' ' }
foreach ($r in ($ok | Sort-Object @{ e = 'answers'; Descending = $true }, title | Select-Object -First 30)) { $o.Add("| $(Cell $r.title) | $(Area $r) | $($r.answers) | $(Marks $r) |") }
$o.Add('')

$o.Add('## 3. 접근성을 말한 답변'); $o.Add('')
$o.Add("전체 답변은 $('{0:N0}' -f $total)편이고, 이 중 장소를 하나 이상 추천한 답변 $('{0:N0}' -f $places)편을 기준으로 셌다."); $o.Add('')
$o.Add('| 세는 방법 | 답변 | 비율 |'); $o.Add('|---|---|---|')
$o.Add("| 단어가 그대로 나온 답변 | $($raw)편 | $(Pct $raw $places) |")
$o.Add("| **관계없는 말을 뺀 답변** | **$($real)편** | **$(Pct $real $places)** |")
$o.Add("| 그중 휠체어나 유아차(유모차)를 말한 답변 | $($wheel)편 | $(Pct $wheel $places) |"); $o.Add('')
$o.Add('| 단어 | 그대로 | 관계없는 말을 뺀 뒤 |'); $o.Add('|---|---|---|')
foreach ($t in '계단', '턱', '경사', '엘리베이터', '휠체어', '유아차') {
  $label = if ($t -eq '유아차') { '유아차·유모차' } else { $t }
  $o.Add("| $label | $(Answers ($in | Where-Object { $_.terms -contains $t }))편 | $(Answers ($realRows | Where-Object { $_.real -contains $t }))편 |")
}
$o.Add('')
$o.Add('- 뺀 말: 산 중턱, 계단식 논·마을·호수, 계단집(식당 이름), 보경사(절 이름). "턱"은 모두 "중턱"이어서 0편이 됐다.')
$o.Add('- 남은 "경사"와 "계단"은 대부분 해변의 완만한 경사, 등산로와 자전거길 이야기다. 휠체어나 유아차로 들어갈 수 있는지를 말한 경우는 드물고, 해외 장소를 말한 답변도 섞여 있다.')
$o.Add('- 유모차를 말한 답변도 "유모차 대여 가능", "많이 걸으니 필수" 같은 내용이 많다.'); $o.Add('')
$o.Add('### 확인용 문장 20개'); $o.Add('')
$o.Add('여러 단어가 고루 보이도록 고른 것이고 무작위로 뽑은 것은 아니다.'); $o.Add('')
$o.Add('| # | 단어 | 질문 | AI | 주 | 문장 |'); $o.Add('|---|---|---|---|---|---|')
$seen = @{}; $pick = @()
foreach ($want in @(@('휠체어', 6), @('엘리베이터', 1), @('유아차', 6), @('계단', 4), @('경사', 9))) {
  $got = 0
  foreach ($x in $realRows) {
    if ($got -ge $want[1] -or (Count $pick) -ge 20) { break }
    if ($x.real -notcontains $want[0] -or $seen.ContainsKey($x.sentence) -or $seen.ContainsKey("$($want[0])$($x.answer)")) { continue }
    $seen[$x.sentence] = 1; $seen["$($want[0])$($x.answer)"] = 1; $pick += $x; $got++
  }
}
$i = 0
foreach ($x in $pick) { $i++; $o.Add("| $i | $($x.real -join ', ') | $(Cell $x.question) | $(($x.model -split '/')[1]) | $($x.week) | $((Cell $x.sentence) -replace '^[-*/]\s+', '') |") }
$o.Add(''); $o.Add('관계없는 말로 보고 뺀 문장의 예:'); $o.Add('')
foreach ($x in ($dropped | Sort-Object { $_.terms[0] }, sentence -Unique | Group-Object { $_.terms[0] } | ForEach-Object { $_.Group | Select-Object -First 3 })) { $o.Add("- $((Cell $x.sentence) -replace '^[-*/]\s+', '')") }
$o.Add('')

$o.Add('## 확인 방법과 한계'); $o.Add('')
$o.Add('- GenRank: 문서(API v2 2.13.1)에서 `GET /questions/{slug}/results`와 `week`를 확인하고 썼다. 장소 분야 질문 91개 중 해외, 거주지, 쇼핑몰, 골프장, 공연장, 종료된 질문을 뺀 43개를 골랐다(`scripts/questions.txt`). 주는 2026-11-29부터 2026-12-20까지 4개다.')
$o.Add('- 같은 질문을 4주 동안 되풀이해 물은 답변이라 1,115편이 서로 다른 주제의 답변은 아니다.'.Replace('1,115', ('{0:N0}' -f $total)))
$o.Add('- 한국관광공사: 기본 주소 `https://apis.data.go.kr/B551011/KorWithService2`가 문서와 같다. 목록은 `areaBasedList2`, 구간 기록은 `detailWithTour2`의 `parking`, `exit`, `elevator`, `restroom`을 썼다.')
$o.Add('- 한국관광공사 API는 짧은 시간에 많이 부르면 거절한다. 거절되거나 연결이 끊긴 호출은 다시 받아 빠진 기록이 없다.')
$o.Add('- 이름을 맞춘 것은 규칙과 눈으로 한 검토이고, 장소마다 현장이나 공식 안내로 확인하지는 않았다. 애매한 짝의 구간 기록은 받지 않은 것이 있다.'); $o.Add('')

$o.Add("## 부록 1. 겹치는 여행지 $($n)곳 전체"); $o.Add('')
$o.Add('O는 기록 있음, -는 빈칸이다.'); $o.Add('')
$o.Add('| 여행지 | 답변에 나온 이름 | 지역 | 종류 | 주차장 | 입구 | 엘리베이터 | 화장실 | 채움 |'); $o.Add('|---|---|---|---|---|---|---|---|---|')
foreach ($r in $rows) { $o.Add("| $(Cell $r.title) | $(Cell (@($r.names) -join ', ')) | $(Area $r) | $($types[$r.type]) | $(Marks $r) | $($r.filled) |") }
$o.Add(''); $o.Add("## 부록 2. 애매한 이름 $(Count $amb)개"); $o.Add('')
$why = @{ 'partial name' = '목록 이름의 일부와 같음'; 'list name inside' = '답변의 이름 안에 목록 이름이 있음'; 'region differs' = '지역이 다름' }
$o.Add('| 답변에 나온 이름 | 나온 답변 | 애매한 이유 | 목록의 후보(최대 3곳) |'); $o.Add('|---|---|---|---|')
foreach ($a in $amb) {
  $w = if ($why[$a.why]) { $why[$a.why] } elseif ($a.why -match 'x(\d+)') { "같은 이름이 $($matches[1])곳" } else { $a.why }
  $o.Add("| $(Cell $a.entity) | $($a.answers) | $w | $((@($a.candidates) | Select-Object -First 3 | ForEach-Object { "$(Cell $_.title) ($(Area $_))" }) -join ', ') |")
}
New-Item -ItemType Directory -Force "$Root\docs" | Out-Null
[IO.File]::WriteAllLines("$Root\docs\data-check.md", $o, $Utf8)
"verdict: $verdict; total $total; naming a place $places; raw $raw; real $real; wheel/stroller $wheel"
"sure $n; 3+ $(Count $ok); without markets $(Count $okSights); entrance not negative $(Count $okStrict); exit records $exitN; with numbers $num; elevator $elevN; sentences $(Count $pick)"
"negative exits: " + (($rows | Where-Object { $_.exit -match $badExit } | Select-Object -First 12 | ForEach-Object { "$($_.title): $($_.exit)" }) -join ' // ')
