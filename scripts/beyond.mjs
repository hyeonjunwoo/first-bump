// Mountains, trails, beaches and islands: the four sections end at the entrance, but the way goes on.
// These places get one more section at the end of the road, 탐방로 (trail) or 모래사장 (sand).
import fs from 'node:fs'

// Category codes (lclsSystm3) of the tourism API: mountains and forests, islands, caves, wetlands,
// recreation forests, arboretums and gardens; and beaches.
const TRAIL = /^NA(01|0205|0301|0304|0406|0407)/
const SAND = /^NA0209/
const byHand = new Map(fs.readFileSync(new URL('./long-walk.txt', import.meta.url), 'utf8')
  .split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split('|')).map(([id, key]) => [id, key]))

export function beyondOf(t) {
  const code = t.lclsSystm3 ?? ''
  return byHand.get(t.contentid) ?? (SAND.test(code) ? 'sand' : TRAIL.test(code) ? 'trail' : null)
}

const ABOUT = { trail: /탐방로|산책로|등산로|숲길|둘레길|데크|흙길/, sand: /모래|백사장|해변용|해변 옆/ }
const WAY = { trail: '(?:탐방로|산책로|등산로|숲길|둘레길)', sand: '(?:모래사장|백사장)' }
const FIELDS = ['exit', 'route', 'handicapetc', 'wheelchair']

// ok only when a record says wheels can use the way itself. "A barrier-free path exists" or a path beside
// the beach is shown as written, but says nothing about the whole way, so it stays unknown.
export function classifyBeyond(key, d) {
  const found = FIELDS
    .map((f) => (d[f] ?? '').replace(/<br\s*\/?>/g, ' ').replace(/_무장애 편의시설/g, '').replace(/\s+/g, ' ').trim())
    .filter((v) => ABOUT[key].test(v))
  const text = [...new Set(found)].join(' / ')
  if (new RegExp(`${WAY[key]}[^./]*(어려|어렵|힘들|불가)`).test(text)) return { status: 'blocked', text }
  if (new RegExp(`${WAY[key]}[^./]*휠체어[^./]*(용이|쉬움|가능)(?!한)`).test(text) && !/일부|구간/.test(text)) return { status: 'ok', text }
  return { status: 'unknown', text }
}
