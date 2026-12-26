// How a written record becomes 지나감(ok) / 막힘(blocked) / 모름(unknown), and how "this answer mentions
// this section" is decided. Anything not clearly understood is unknown, never ok.

export const SEGMENTS = [
  { key: 'parking', field: 'parking', label: '주차장' },
  { key: 'entrance', field: 'exit', label: '입구' },
  { key: 'elevator', field: 'elevator', label: '엘리베이터' },
  { key: 'restroom', field: 'restroom', label: '화장실' },
]

const NO_STEP = /(턱|단차|계단|경사)(\s*(및|와|과)\s*(턱|단차|계단|경사))*\s*(이|가|은|는)?\s*(거의\s*)?(없음|없는|없고|없어|없이|없으)|무단차/g
const STEP = /턱|단차|계단/
const HARD = /(접근|이동|진입|출입|이용)\s*(이|은|하기|하기가)?\s*(불가|어려|어렵|힘들)|불가능|불가$|어려움/

export function classify(key, value) {
  const text = value.replace(/<br\s*\/?>/g, ' ').replace(/_무장애 편의시설/g, '').replace(/\s+/g, ' ').trim()
  if (!text) return { status: 'unknown', text: '' }
  if (key === 'entrance') {
    const flat = /(턱|단차)[^.]*없|무단차/.test(text)
    const rest = text.replace(NO_STEP, ' ')
    if (/계단.*(턱 없는|경사로).*(이용할 수 있|이용 가능|접근 가능)/.test(text)) return { status: 'ok', text }
    if (STEP.test(rest) || HARD.test(rest)) return { status: 'blocked', text }
    if (/협소|가파|좁/.test(text)) return { status: 'unknown', text }
    if (flat || /높낮이 차가 없|접근\s*(이\s*)?가능|경사로|진입\s*(이\s*)?가능|평탄|휠체어[^.]*(통과|출입|진입|이동)\s*(이\s*)?(가능|쉬움)/.test(rest)) return { status: 'ok', text }
    return { status: 'unknown', text }
  }
  const has = /있음|있으며|있어|가능|설치|운행|구비|보유/.test(text)
  if (key === 'elevator') {
    if (!has && /없음|불가/.test(text)) return { status: 'blocked', text }
    // a wheelchair lift alone is not an elevator
    if (/리프트/.test(text) && !/엘리베이터|엘레베이터|승강기/.test(text)) return { status: 'unknown', text }
    return { status: has ? 'ok' : 'unknown', text }
  }
  // parking and restroom: only a record about disabled or wheelchair use counts
  const noun = key === 'parking' ? '주차' : '화장실'
  if (!has && new RegExp(`${noun}[^.]{0,8}(없음|불가)`).test(text)) return { status: 'blocked', text }
  const counted = key === 'parking' ? /\d+\s*(대|면|칸|개)/.test(text) : /장애인[^.]*화장실/.test(text)
  return { status: /장애인|휠체어/.test(text) && (has || counted) ? 'ok' : 'unknown', text }
}

// Facilities are 있음 or 없음 only when a record says so. A blank is "none" (no record), which is not 없음.
const NURSING = /수유실/
const DIAPER = /기[저져][귀위]\s*(교환|갈이|가는)/ // the records also spell it 기져귀 and 기저위
function find(word, values) {
  const hits = values.flatMap((v) => (v ?? '').split(/<br\s*\/?>|\n|(?<=있음)\s*(?=[-가-힣])/)).map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => word.test(l))
  if (!hits.length) return { state: 'none', text: '' }
  const no = (l) => new RegExp(word.source + '[^.,]{0,8}(없음|없습|불가)').test(l)
  return { state: hits.every(no) ? 'no' : 'yes', text: [...new Set(hits)].join(' / ') }
}
export function facilities(d) {
  const from = (key, field) => {
    const { status, text } = classify(key, d[field] ?? '')
    return { state: status === 'ok' ? 'yes' : status === 'blocked' ? 'no' : text ? 'unclear' : 'none', text }
  }
  return {
    diaper: find(DIAPER, [d.lactationroom, d.infantsfamilyetc, d.restroom, d.babysparechair]),
    nursing: find(NURSING, [d.lactationroom, d.infantsfamilyetc]),
    parking: from('parking', 'parking'),
    restroom: from('restroom', 'restroom'),
  }
}

const flatName = (s) => s.replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[^\p{L}\p{Nd}]/gu, '').toLowerCase()

// The part of an answer that is about one place. A line naming the place counts. The lines under it count
// only when the place is the subject of that line (a heading or list item that starts with its name),
// and only until the next heading, the next item of the same level or the next place.
export function passageOf(text, names, others) {
  const mine = [...new Set(names.map(flatName))].filter((n) => n.length >= 2)
  const rest = others.map(flatName).filter((n) => n.length >= 2 && !mine.some((m) => m.includes(n) || n.includes(m)))
  const out = []
  let depth = null // null: closed; otherwise lines indented deeper than this belong to the place
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue
    const flat = flatName(line)
    const indent = line.match(/^\s*/)[0].length
    const elsewhere = rest.some((n) => flat.includes(n))
    if (mine.some((n) => flat.includes(n))) {
      // a line may list several places; keep only the sentences that name this one
      if (elsewhere) out.push(...line.split(/(?<=[.!?])\s+/).filter((s) => mine.some((n) => flatName(s).includes(n))))
      else out.push(line)
      const title = /^\s*(#|\d+[.)]|\*\*)/.test(line) && !/[.!?다요]\s*$/.test(line.trim())
      const item = /^\s*([-*•]|\d+[.)])\s/.test(line)
      const subject = mine.some((n) => { const at = flat.indexOf(n); return at >= 0 && at <= 8 })
      depth = !elsewhere && subject && (title || item) ? (title ? -1 : indent) : null
    } else if (depth !== null) {
      const bullet = /^\s*[-*•]\s/.test(line)
      if (elsewhere || indent <= depth || (depth === -1 && !bullet)) depth = null
      else out.push(line)
    }
  }
  return out
}
const WORDS = {
  parking: /주차/,
  entrance: /출입구|출입문|입구(?!역)|문턱|(?<!중)턱(이|을|은| )|단차|계단(?!식|집)|경사로/,
  elevator: /엘리베이터|엘레베이터|승강기/,
  restroom: /화장실/,
  // the way beyond the entrance, see beyond.mjs
  trail: /탐방로|등산로|산책로|둘레길|데크|흙길/,
  sand: /(?<!은)모래|백사장/,
}
export function segmentQuote(key, passage) {
  for (const line of passage) {
    for (const s of line.split(/(?<=[.!?])\s+/)) {
      if (WORDS[key].test(s)) return s.replace(/\*\*|\[\d+\]/g, '').replace(/^[\s*\-|#]+|[\s|]+$/g, '').trim()
    }
  }
  return null
}

export function firstPhone(text) {
  const m = (text ?? '').replace(/<[^>]+>/g, ' ').match(/(?<!\d)(0\d{1,2}[-)\s]\s?\d{3,4}-\d{4}|1\d{3}-\d{4}|0\d{3}-\d{3}-\d{4})(?!\d)/)
  return m ? m[1].replace(/[)\s]+/g, '-').replace(/--/g, '-') : ''
}
