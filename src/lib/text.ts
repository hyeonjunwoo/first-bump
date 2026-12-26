import type { Facility, FacilityKey, Mode, SegmentKey, Shown, Status } from './types'

export const NAME = '막힘없길'
export const TAGLINE = '그대의 앞길에 막힘없게 저희가 가볼게요'

export const STATUS_WORD: Record<Status, string> = { ok: '기록 있음', blocked: '막힘', unknown: '모름' }
export const ENTRANCE_ONLY = '입구까지만 확인됨'
export const SHOWN_WORD: Record<Shown, string> = { ...STATUS_WORD, mine: '내가 확인함' }
// "serpapi/google-ai-overview" -> "Google AI Overview"
export const modelName = (id: string) =>
  id.split('/').at(-1)!.split('-').map((w) => (/^(ai|gpt)$/.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1))).join(' ')
export const MODE_WORD: Record<Mode, string> = { stroller: '유아차', wheelchair: '휠체어' }

export const FACILITY_WORD: Record<Facility['state'], string> = { yes: '있음', no: '없음', unclear: '확인 필요', none: '기록 없음' }
export const FACILITIES: Record<Mode, { key: FacilityKey; label: string; ask: string }[]> = {
  stroller: [{ key: 'diaper', label: '기저귀교환대', ask: '기저귀교환대가 있나요? 어디에 있나요?' }, { key: 'nursing', label: '수유실', ask: '수유실이 있나요? 어디에 있나요?' }],
  wheelchair: [{ key: 'parking', label: '장애인 주차구역', ask: '장애인 주차구역이 있나요?' }, { key: 'restroom', label: '장애인 화장실', ask: '장애인 화장실이 있나요?' }],
}

export const genrankPlace = (slug: string) => `https://www.genrank.com/ko-kr/e/${encodeURIComponent(slug)}`
export const genrankQuestion = (slug: string) => `https://www.genrank.com/ko-kr/q/${encodeURIComponent(slug)}`
export const TOUR_SOURCE = 'https://www.data.go.kr/data/15101897/openapi.do'

export const ASK: Record<SegmentKey, Record<'blocked' | 'unknown', string>> = {
  parking: {
    blocked: '장애인 주차장이 없다고 적혀 있던데, 입구 가까이 차를 댈 수 있는 곳이 있나요?',
    unknown: '입구 가까이 차를 대고 내릴 수 있는 자리가 있나요? 거기서 입구까지 턱은 없나요?',
  },
  entrance: {
    blocked: '들어가기 어려운 구간이 있다고 적혀 있던데, 돌아서 갈 수 있는 길이 있나요?',
    unknown: '입구에 턱이나 계단이 있나요? 있다면 경사로로 들어갈 수 있나요?',
  },
  elevator: {
    blocked: '엘리베이터가 없다고 적혀 있던데, 계단 없이 볼 수 있는 곳은 어디까지인가요?',
    unknown: '안에서 층을 옮겨야 하나요? 그렇다면 타고 갈 수 있는 엘리베이터가 있나요?',
  },
  restroom: {
    blocked: '장애인 화장실이 없다고 적혀 있던데, 가까이에 쓸 수 있는 곳이 있나요?',
    unknown: '바퀴가 들어갈 수 있는 넓은 화장실이 있나요? 어디에 있나요?',
  },
  trail: {
    blocked: '안쪽 길에 가기 어려운 구간이 있다고 적혀 있던데, 바퀴로 갈 수 있는 길은 어디까지인가요?',
    unknown: '입구를 지나 안쪽 길은 바퀴로 어디까지 갈 수 있나요? 계단이나 가파른 곳, 흙길이 있나요?',
  },
  sand: {
    blocked: '모래사장은 가기 어렵다고 적혀 있던데, 바퀴로 바다 가까이 갈 수 있는 길이 있나요?',
    unknown: '모래사장에 바퀴가 지나갈 수 있는 길이나 매트가 깔려 있나요? 바다 가까이 어디까지 갈 수 있나요?',
  },
}
export const askSentence = (key: SegmentKey, status: 'blocked' | 'unknown', mode: Mode) =>
  `안녕하세요, ${mode === 'stroller' ? '유아차를 밀고' : '휠체어로'} 가려고 합니다. ${ASK[key][status]}`

export const dateWords = (d: string) => {
  const [y, m, day] = d.split('-').map(Number)
  return `${y}년 ${m}월 ${day}일`
}
export const shortRange = (weeks: string[]) => [weeks[0], weeks.at(-1)!].map((d) => d.replaceAll('-', '.')).join('~')

const SHORT: Record<string, string> = { 충청북도: '충북', 충청남도: '충남', 전라남도: '전남', 전라북도: '전북', 경상북도: '경북', 경상남도: '경남' }
export const shortRegion = (sido: string) => SHORT[sido] ?? sido.replace(/(통합특별시|특별자치도|특별자치시|특별시|광역시|도)$/, '')
export const regionPath = (name: string) => `/explore/${encodeURIComponent(name)}`

export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')
