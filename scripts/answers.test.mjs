import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { TERMS, countTerms, cut, excerpts, plain } from './answers.mjs'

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
test('an excerpt keeps the words of the answer', () => {
  assert.equal(plain('- **경복궁**: 넓은 고궁입니다.[4] [10]'), '경복궁: 넓은 고궁입니다.')
  assert.equal(cut('가나다 라마바 사아자', 8), '가나다 라마바…')
  const got = excerpts([{ model: 'a/b', question: 'q', passage: ['- **경복궁**: 산책하기 좋은 고궁입니다. 주차장이 좁습니다.', '| 경복궁 | 궁궐 |'] }], ['경복궁'], 4)
  assert.deepEqual(got, [{ text: '경복궁: 산책하기 좋은 고궁입니다.', model: 'a/b', question: 'q' }])
})
test('stored counts and roads are consistent', () => {
  const read = (f) => JSON.parse(fs.readFileSync(new URL('../data/' + f, import.meta.url), 'utf8'))
  const facts = read('facts.json')
  const site = read('site.json')
  assert.equal(facts.weeks[0].week, site.week)
  assert.ok(facts.weeks.length >= 1 && facts.weeks.length <= 4)
  for (const w of facts.weeks) for (const t of TERMS) assert.ok(w.counts[t.key] >= 0 && w.counts[t.key] <= w.answers)
  const asked = new Set(site.questions.map((q) => q.slug))
  for (const p of site.places) for (const r of p.road) assert.ok(r.text && r.model && asked.has(r.question), p.title)
})
