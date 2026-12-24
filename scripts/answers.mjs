// What the AI answers say: short excerpts that become the road, and how many answers use the access words.
// The decisions about 막힘 and 모름 are in rules.mjs and are not touched here.
import { segmentQuote, SEGMENTS } from './rules.mjs'

// Removes only markup and citation marks; the words stay as the answer has them.
export const plain = (s) => s
  .replace(/\[([^\]]+)\]\(https?:[^)]*\)/g, '$1')
  .replace(/\[강조 표시 (시작|끝)\]/g, '')
  .replace(/\\([~()[\]*])/g, '$1')
  .replace(/\*\*|__|`/g, '')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/(\s*\[\d+\])+/g, '')
  .replace(/\s\d{1,2}\s\.\s*$/, '')
  .replace(/^[\s>#]*(?:[-*•]\s+|\d+[.)]\s+)?/, '')
  .replace(/\s+/g, ' ').trim()

export function cut(text, max) {
  if (text.length <= max) return text
  const at = text.lastIndexOf(' ', max)
  return text.slice(0, at > max / 2 ? at : max).replace(/[\s,·:(]+$/, '') + '…'
}

const flat = (s) => s.replace(/[^\p{L}\p{Nd}]/gu, '').toLowerCase()
// Skipped: a phone number, a sentence broken in the answer itself, a neighbour described by where it stands
const SKIP = /https?:|www\.|[:：]$|\d{2,4}-\d{3,4}|[은는] [이가] |(바로 앞|바로 옆|맞은편|근처|인근)에 (위치|있는)/
const SENTENCE = /(다|요|죠)[.!]?$|[.!?]$/

// Up to `max` sentences about one place, from different answers first. Sentences that speak of a section
// (parking, entrance and so on) are left out: those belong to the section itself.
export function excerpts(answers, names, max) {
  const mine = names.map(flat).filter((n) => n.length >= 2)
  const found = []
  answers.forEach((a, answer) => {
    for (const line of a.passage) {
      const row = line.trim().startsWith('|') || line.split('|').length > 2
      const parts = row ? line.split('|') : line.split(/(?<=[.!?])\s+/)
      for (const part of parts) {
        const text = plain(part)
        if (text.length < 6 || SKIP.test(text)) continue
        if (SEGMENTS.some((s) => segmentQuote(s.key, [text]))) continue
        const at = Math.min(...mine.map((n) => flat(text).indexOf(n)).filter((i) => i >= 0))
        const named = at !== Infinity
        const whole = SENTENCE.test(text) && text.length >= 12
        if (row && !whole) continue
        if (!named && !whole) continue
        found.push({ answer, text, model: a.model, question: a.question, rank: named && whole ? (at <= 12 ? 0 : 0.5) : whole ? 1 : 2 }) // a name far into the sentence is often not its subject
      }
    }
  })
  found.sort((a, b) => a.rank - b.rank || Math.abs(a.text.length - 34) - Math.abs(b.text.length - 34))
  const out = []
  for (const fresh of [true, false]) {
    for (const f of found) {
      if (out.length >= max) break
      if (out.some((o) => o.text === f.text) || (fresh && out.some((o) => o.answer === f.answer))) continue
      if (f.rank === 2 && out.length) continue // a bare name is used only when there is nothing else
      out.push(f)
    }
  }
  return out.map(({ text, model, question }) => ({ text: cut(text, 90), model, question }))
}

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
