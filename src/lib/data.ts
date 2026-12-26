import 'server-only'
import site from '../../data/site.json'
import counted from '../../data/facts.json'
import { ENTRANCE_ONLY, shortRegion } from './text'
import type { Place, Question, SegmentKey, Stop } from './types'

// data/site.json is written by scripts/update-data.mjs from stored API responses. Nothing here is typed in by hand.
export const week: string = site.week
export const tourCheckedAt: string = site.tourCheckedAt
export const places = site.places as Place[]
export const questions = site.questions as Question[]
const byId = new Map(places.map((p) => [p.id, p]))

// How many answers naming a place use each access word, over the stored weeks (up to four).
type Term = 'step' | 'stairs' | 'slope' | 'elevator' | 'nursing' | 'restroom'
const LABEL: [Term, string][] = [['step', '턱(단차 포함)'], ['stairs', '계단'], ['slope', '경사'], ['elevator', '엘리베이터'], ['nursing', '수유실'], ['restroom', '장애인 화장실']]
export const facts = {
  questions: counted.questions,
  weeks: counted.weeks.map((w) => w.week).sort(),
  answers: counted.weeks.reduce((n, w) => n + w.answers, 0),
  terms: LABEL.map(([key, label]) => ({ key, label, answers: counted.weeks.reduce((n, w) => n + w.counts[key], 0) })),
}
// How many answers of the stored weeks name a place. Most named first; equal counts in 가나다 order.
const named = counted.weeks.map((w) => w.named as unknown as Record<string, number>)
export const namedIn = (id: string) => named.reduce((n, w) => n + (w[id] ?? 0), 0)
export const byNamed = (sido?: string) =>
  places.filter((p) => !sido || p.sido === sido).sort((a, b) => namedIn(b.id) - namedIn(a.id) || a.title.localeCompare(b.title, 'ko'))
export const regions = [...new Set(places.map((p) => p.sido))]
  .map((sido) => ({ sido, name: shortRegion(sido) }))
  .sort((a, b) => a.name.localeCompare(b.name, 'ko'))
// the address part can arrive percent-encoded
export const getRegion = (param: string) => {
  try { return regions.find((r) => r.name === decodeURIComponent(param).normalize('NFC')) } catch { return undefined }
}
export const getPlace = (id: string) => byId.get(id)
export const getQuestion = (slug: string) => questions.find((q) => q.slug === slug)

export const SEGMENTS: { key: SegmentKey; label: string }[] = [
  { key: 'parking', label: '주차장' },
  { key: 'entrance', label: '입구' },
  { key: 'elevator', label: '엘리베이터' },
  { key: 'restroom', label: '화장실' },
  { key: 'trail', label: '탐방로' },
  { key: 'sand', label: '모래사장' },
]

// An elevator without a clear record is left out of the road instead of being shown as 모름.
export const stopsOf = (p: Place): Stop[] => SEGMENTS.flatMap((s) => {
  const g = p.segments[s.key]
  return g && (s.key !== 'elevator' || g.status !== 'unknown') ? [{ ...s, ...g }] : []
})
// Mountains, trails, beaches and islands: the way goes on after the entrance (scripts/beyond.mjs).
export const beyondOf = (p: Place) => p.segments.trail ?? p.segments.sand

export function tally(p: Place) {
  const c = { ok: 0, blocked: 0, unknown: 0 }
  for (const s of stopsOf(p)) c[s.status]++
  return c
}
// Everything up to the entrance is recorded, and nothing certain about the way after it.
export const entranceOnly = (p: Place) => {
  const c = tally(p)
  return beyondOf(p)?.status === 'unknown' && c.blocked === 0 && c.unknown === 1
}
export function tallyWords(p: Place) {
  if (entranceOnly(p)) return ENTRANCE_ONLY
  const c = tally(p)
  return [`기록 ${c.ok}`, c.blocked ? `막힘 ${c.blocked}` : '', c.unknown ? `모름 ${c.unknown}` : ''].filter(Boolean).join(', ')
}

// Places named for the same question that have no blocked record. Places with a long way beyond the
// entrance are left out: their records cover only a part of the visit. Nearby ones and ones with fewer
// unknown sections come first; the order says nothing about popularity or quality.
export function alternatives(p: Place, max = 5) {
  const asked = new Set(p.questions)
  return places
    .filter((o) => o.id !== p.id && !beyondOf(o) && tally(o).blocked === 0 && o.questions.some((q) => asked.has(q)))
    .map((o) => ({ o, near: o.sido === p.sido ? 0 : 1, unknown: tally(o).unknown }))
    .sort((a, b) => a.near - b.near || a.unknown - b.unknown || a.o.title.localeCompare(b.o.title, 'ko'))
    .slice(0, max)
    .map((x) => x.o)
}
