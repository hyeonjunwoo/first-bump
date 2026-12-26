import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { TERMS, countNamed, countTerms } from './answers.mjs'

const said = (text) => countTerms([{ status: 'ok', response_text: text, entities: [{}] }]).counts

test('words are counted by answer, without the lookalikes', () => {
  assert.equal(said('토함산 중턱의 석굴암').step, 0)
  assert.equal(said('입구에 턱이 있습니다').step, 1)
  assert.equal(said('계단식 논과 계단집').stairs, 0)
  assert.equal(said('계단이 많고 계단이 가파릅니다').stairs, 1)
  assert.equal(said('보경사 계곡').slope, 0)
  assert.equal(said('화장실이 구분돼 있고 장애인 편의시설도 있습니다').restroom, 0)
  assert.equal(said('장애인 전용 화장실이 있습니다').restroom, 1)
  assert.equal(said('카페 수유점').nursing, 0)
})
test('only answers that name a place are in the base', () => {
  assert.equal(countTerms([{ status: 'ok', response_text: '계단', entities: [] }, { status: 'error', response_text: null }]).answers, 0)
})
test('a place is counted once per answer', () => {
  const match = (name) => ({ 경복궁: { contentid: '1' }, '서울 경복궁': { contentid: '1' }, 창덕궁: { contentid: '2' } })[name] ?? null
  const ok = (...names) => ({ status: 'ok', response_text: '답', entities: names.map((name) => ({ name })) })
  assert.deepEqual(countNamed([ok('경복궁', '서울 경복궁'), ok('경복궁', '창덕궁', '모르는 곳'), { status: 'error', entities: [{ name: '창덕궁' }] }], match), { 1: 2, 2: 1 })
})
test('stored counts are consistent', () => {
  const read = (f) => JSON.parse(fs.readFileSync(new URL('../data/' + f, import.meta.url), 'utf8'))
  const facts = read('facts.json')
  const site = read('site.json')
  assert.equal(facts.weeks[0].week, site.week)
  assert.ok(facts.weeks.length >= 1 && facts.weeks.length <= 4)
  for (const w of facts.weeks) for (const t of TERMS) assert.ok(w.counts[t.key] >= 0 && w.counts[t.key] <= w.answers)
  for (const w of facts.weeks) for (const n of Object.values(w.named)) assert.ok(n >= 1 && n <= w.answers)
  for (const p of site.places) assert.equal(facts.weeks[0].named[p.id], p.answers, p.title) // two separate counts of the same week
})
