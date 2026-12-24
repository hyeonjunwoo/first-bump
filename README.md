# 첫 턱

<!-- fact -->
**여행지를 추천한 AI 답변 1,102편 중 "장애인 화장실"을 말한 답변은 0편이었습니다.**
<!-- /fact -->

AI가 추천한 그곳, 바퀴로 끝까지 갈 수 있을까요?

유아차나 휠체어로 집을 나서기 직전인 사람을 위한 웹 서비스입니다. 여행지를 고르고 화면에서 바퀴를 밀면 주차장, 입구, 엘리베이터, 화장실을 차례로 지납니다. 턱이나 계단처럼 어려움을 적은 기록이 있으면 "막힘", 기록이 없거나 뜻이 분명하지 않으면 "모름"으로 멈춥니다. 엘리베이터는 기록이 있는 곳에서만 구간으로 보여줍니다. 유아차를 고르면 기저귀교환대와 수유실, 휠체어를 고르면 장애인 주차구역과 장애인 화장실이 있는지도 알려줍니다. 멈춘 자리에서 그곳을 추천한 AI 답변 중 몇 편이 이 구간을 말했는지 보고, 전화로 물을 문장과 번호, 막힌 기록이 없는 다른 추천지를 확인할 수 있습니다.

## 실행

Node.js 22 이상이 필요합니다.

```
npm install
npm run dev
```

http://localhost:3000 을 엽니다. 화면은 저장된 `data/site.json`만으로 동작하므로 키가 없어도 볼 수 있습니다. 새 측정 주 확인과 자료 갱신에는 `.env.local`이 필요합니다.

```
GENRANK_API_KEY=
TOUR_API_KEY=
```

| 명령 | 하는 일 |
|---|---|
| `npm run build`, `npm start` | 배포용으로 만들고 실행 |
| `npm test` | 막힘/모름 판정, 답변 세기, 저장 자료 검사 |
| `npm run update-data` | 새 측정 주가 있을 때만 응답을 받아 `data/site.json`과 `data/facts.json`을 다시 만들고 이 문서 맨 위의 수를 고침 |
| `npm run check-keys` | 빌드 뒤, 브라우저로 가는 파일에 API 키가 없는지 검사 |
| `node scripts/walkthrough.mjs` | `npm start` 상태에서 390px 화면을 터치, 버튼, 키보드로 끝까지 사용 (Microsoft Edge 필요) |

배포한 서버에는 `GENRANK_API_KEY`만 넣으면 됩니다. 자체 도메인을 쓰면 `NEXT_PUBLIC_SITE_URL`에 그 주소를 넣습니다. 공유 이미지와 사이트맵 주소에 쓰입니다.

## 자동 갱신

GitHub Actions(`.github/workflows/update-data.yml`)가 매주 월요일과 수요일 오전 6시(한국 시간)에 새 측정 주를 확인합니다. 새 주가 있으면 자료를 받아 다시 만들고, 테스트, 빌드, 키 검사를 모두 통과할 때만 기본 브랜치에 커밋합니다. 저장소의 **Settings → Secrets and variables → Actions**에 `GENRANK_API_KEY`와 `TOUR_API_KEY`를 넣어야 합니다.

## 사용한 API

**GenRank API v2** (`https://www.genrank.com/api/v2`)

| 경로 | 쓰임 |
|---|---|
| `GET /runs` | 가장 최근에 끝난 측정 주 확인 (서버에서 하루 한 번) |
| `GET /questions/{slug}/results` | 질문별 AI 답변 원문과 답변에 나온 장소 |
| `GET /categories/{key}/questions` | 여행지 관련 질문을 고를 때 사용 |

**한국관광공사 무장애 여행 정보** (`https://apis.data.go.kr/B551011/KorWithService2`)

| 경로 | 쓰임 |
|---|---|
| `GET /areaBasedList2` | 여행지 이름과 주소 |
| `GET /detailWithTour2` | 주차장(`parking`), 입구(`exit`), 엘리베이터(`elevator`), 화장실(`restroom`), 수유실(`lactationroom`), 영유아 시설(`infantsfamilyetc`) 기록 |
| `GET /detailIntro2` | 문의 전화번호 |

## 자료를 다루는 방법

- 최신 측정 주의 답변에 나오고, 무장애 여행 정보에 이름이 같은 곳이 하나뿐이며, 네 구간 중 세 곳 이상 기록이 있는 여행지만 보여줍니다. 다른 지역의 동명 장소일 수 있는 이름은 `scripts/review.txt`에 적어 뺐습니다.
- 막힘과 모름의 기준은 `scripts/rules.mjs`에 있습니다. 확실하지 않은 기록은 모두 모름입니다. 다만 엘리베이터는 기록이 없거나 분명하지 않으면 구간에서 빼고, 구간별 기록 아래에 그 사실을 적습니다. 시설은 빈칸을 "없음"이 아니라 "기록 없음"으로 표시합니다.
- "이 구간을 말한 답변"은 답변에서 그 여행지를 설명한 부분에 주차, 입구, 턱, 계단, 엘리베이터, 화장실 같은 말이 있을 때만 셉니다. 문장을 규칙으로 찾기 때문에 놓치거나 잘못 세는 경우가 있을 수 있습니다.
- 맨 위의 수는 여행지 관련 질문 43개에 AI가 장소를 하나 이상 추천한 답변을 최근 4주 동안 센 것입니다. 질문이 장애인 화장실을 따로 묻지는 않았습니다. 세는 낱말은 `scripts/answers.mjs`에, 항목별 수와 확인용 문장은 `docs/fact-check.md`에 있습니다.
- 기록에는 턱 높이나 경사 같은 수치가 없습니다. 화면의 턱은 막혔다는 표시이며 실제 높이가 아닙니다.
- 기록이 있어도 끝까지 갈 수 있다는 보장은 아닙니다. 방문 전에 전화로 확인해야 합니다.
- API 응답 원문(`data/raw`)은 저장소에 올리지 않습니다. 사전 조사는 `docs/data-check.md`에 있습니다.

## 출처

- AI 답변: 출처: GenRank.com
- 무장애 정보: 한국관광공사 무장애 여행 정보 (공공데이터포털)
- 글꼴: Pretendard (SIL Open Font License 1.1)

## 사용한 AI 도구

- Claude Code (Claude Opus 5.6): 데이터 조사, 설계, 코드 작성, 화면 검사, 문서 작성
