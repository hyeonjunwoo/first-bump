import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { beyondOf, classifyBeyond } from './beyond.mjs'

const site = JSON.parse(fs.readFileSync(new URL('../data/site.json', import.meta.url), 'utf8'))
const status = (key, d) => classifyBeyond(key, d).status

test('한라산 and 아차산 do not end at the entrance: the trail is 모름', () => {
  for (const [id, title] of [['127635', '한라산'], ['129552', '아차산']]) {
    assert.equal(beyondOf({ contentid: id, lclsSystm3: 'NA010100' }), 'trail')
    const p = site.places.find((x) => x.id === id)
    if (p) { // a later week may not name it
      assert.equal(p.title, title)
      assert.equal(p.segments.trail.status, 'unknown')
    }
  }
})
test('which places get one more section', () => {
  assert.equal(beyondOf({ contentid: '0', lclsSystm3: 'NA020900' }), 'sand')
  assert.equal(beyondOf({ contentid: '0', lclsSystm3: 'NA020500' }), 'trail')
  assert.equal(beyondOf({ contentid: '3545967', lclsSystm3: 'VE040200' }), 'sand')
  assert.equal(beyondOf({ contentid: '0', lclsSystm3: 'VE070100' }), null)
  assert.equal(beyondOf({ contentid: '0' }), null)
})
test('the way beyond the entrance is 모름 unless a record speaks about the way itself', () => {
  assert.deepEqual(classifyBeyond('trail', { exit: '주출입구는 턱이 없어 휠체어 접근 가능함' }), { status: 'unknown', text: '' })
  assert.deepEqual(classifyBeyond('trail', { handicapetc: '무장애 숲길 있음_무장애 편의시설' }), { status: 'unknown', text: '무장애 숲길 있음' })
  assert.equal(status('trail', { handicapetc: '휠체어 이용 가능한 산책로' }), 'unknown')
  assert.equal(status('trail', { route: '산책로 일부 휠체어 이용 가능' }), 'unknown')
  assert.equal(status('trail', { route: '출입구까지 턱이 없어 휠체어 접근 가능함(흙길구간 있음)' }), 'unknown')
  assert.equal(status('trail', { route: '산책로 내 포토존 제외한 길 휠체어 이동 용이' }), 'ok')
  assert.equal(status('sand', { exit: '휠체어 접근이 가능함(단, 모래사장 접근은 어려움)' }), 'blocked')
  assert.equal(status('sand', { wheelchair: '대여가능(해변용 휠체어 3대)' }), 'unknown')
})
test('stored places have at most one such section, with counts that fit', () => {
  for (const p of site.places) {
    const extra = ['trail', 'sand'].filter((k) => p.segments[k])
    assert.ok(extra.length <= 1, p.title)
    for (const k of extra) {
      const g = p.segments[k]
      assert.ok(g.mentions <= p.answers)
      assert.equal(!!g.quote, g.mentions > 0)
      if (!g.text) assert.equal(g.status, 'unknown')
    }
  }
})
