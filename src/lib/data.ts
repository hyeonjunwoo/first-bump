import 'server-only'
import site from '../../data/site.json'
import type { Place, Question, SegmentKey } from './types'

// data/site.json is written by scripts/update-data.mjs from stored API responses. Nothing here is typed in by hand.
export const week: string = site.week
export const tourCheckedAt: string = site.tourCheckedAt
export const places = site.places as Place[]
export const questions = site.questions as Question[]
const byId = new Map(places.map((p) => [p.id, p]))
export const getPlace = (id: string) => byId.get(id)
export const getQuestion = (slug: string) => questions.find((q) => q.slug === slug)

export const SEGMENTS: { key: SegmentKey; label: string }[] = [
  { key: 'parking', label: '주차장' },
  { key: 'entrance', label: '입구' },
  { key: 'elevator', label: '엘리베이터' },
  { key: 'restroom', label: '화장실' },
]

// An elevator without a clear record is left out of the road instead of being shown as 모름.
export const stopsOf = (p: Place) => SEGMENTS.filter((s) => s.key !== 'elevator' || p.segments.elevator.status !== 'unknown')

export function tally(p: Place) {
  const c = { ok: 0, blocked: 0, unknown: 0 }
  for (const s of stopsOf(p)) c[p.segments[s.key].status]++
  return c
}

// Places named for the same question that have no blocked record. Nearby ones and ones with fewer
// unknown sections come first; the order says nothing about popularity or quality.
export function alternatives(p: Place, max = 5) {
  const asked = new Set(p.questions)
  return places
    .filter((o) => o.id !== p.id && tally(o).blocked === 0 && o.questions.some((q) => asked.has(q)))
    .map((o) => ({ o, near: o.sido === p.sido ? 0 : 1, unknown: tally(o).unknown }))
    .sort((a, b) => a.near - b.near || a.unknown - b.unknown || a.o.title.localeCompare(b.o.title, 'ko'))
    .slice(0, max)
    .map((x) => x.o)
}
