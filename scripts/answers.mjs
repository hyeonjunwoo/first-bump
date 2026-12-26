// How many AI answers use the access words. The decisions about 막힘 and 모름 are in rules.mjs.

// Not about access: halfway up a mountain, terraced fields and villages, a restaurant and a temple name.
export const TERMS = [
  { key: 'step', label: '턱(단차 포함)', word: /(?<!중)턱(?!걸이|없|시도)|단차/ },
  { key: 'stairs', label: '계단', word: /계단(?!식|집)/ },
  { key: 'slope', label: '경사', word: /(?<!보)경사/ },
  { key: 'elevator', label: '엘리베이터', word: /엘리베이터|엘레베이터|승강기/ },
  { key: 'nursing', label: '수유실', word: /수유실/ },
  { key: 'restroom', label: '장애인 화장실', word: /(장애인|다목적)\s*(용|전용|겸용)?\s*화장실/ },
]

// Counts answers, not words: an answer that says 계단 five times is one. The base is answers naming a place.
export function countTerms(responses) {
  const counts = Object.fromEntries(TERMS.map((t) => [t.key, 0]))
  let answers = 0
  for (const r of responses) {
    if (r.status !== 'ok' || !r.response_text || !r.entities?.length) continue
    answers++
    for (const t of TERMS) if (t.word.test(r.response_text)) counts[t.key]++
  }
  return { answers, counts }
}

// How many answers name each place: { contentid: answers }. An answer naming a place twice is one.
export function countNamed(responses, match) {
  const named = {}
  for (const r of responses) {
    if (r.status !== 'ok' || !r.response_text) continue
    const ids = new Set((r.entities ?? []).map((e) => match(e.name)?.contentid).filter(Boolean))
    for (const id of ids) named[id] = (named[id] ?? 0) + 1
  }
  return named
}
