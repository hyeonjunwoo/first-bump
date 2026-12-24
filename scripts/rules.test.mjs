import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { classify, facilities, firstPhone, passageOf, segmentQuote, SEGMENTS } from './rules.mjs'

const status = (key, text) => classify(key, text).status

test('a blank record is unknown, never passable', () => {
  for (const s of SEGMENTS) assert.equal(status(s.key, ' '), 'unknown')
})
test('entrance records', () => {
  assert.equal(status('entrance', '주출입구는 턱이 없어 휠체어 접근 가능함'), 'ok')
  assert.equal(status('entrance', '단차 및 경사가 거의 없음'), 'ok')
  assert.equal(status('entrance', '주출입구는 계단이 있고 내부입구 이용가능'), 'blocked')
  assert.equal(status('entrance', '대부분 무단차로 접근 가능하나 일부구간은 불가'), 'blocked')
  assert.equal(status('entrance', '전각에 경사로가 설치되어 있으나 일부구간 접근 어려움'), 'blocked')
  assert.equal(status('entrance', '주출입구 무단차주출입구 경사로가 가파름'), 'unknown')
  assert.equal(status('entrance', '자동문 있음'), 'unknown')
})
test('other records', () => {
  assert.equal(status('parking', '장애인 주차장 없음'), 'blocked')
  assert.equal(status('parking', '지상 3면 출입구까지 도보10분경사 및 단차 없음'), 'unknown')
  assert.equal(status('parking', '장애인 주차장 있음(3대)_무장애 편의시설'), 'ok')
  assert.equal(status('elevator', '휠체어 리프트 있음'), 'unknown')
  assert.equal(status('restroom', '화장실 있음'), 'unknown')
})
test('a mention counts only in the part about the place', () => {
  const text = '- **경복궁**: 넓은 고궁\n  - 주차장이 좁습니다.\n- **창덕궁**: 화장실이 멀어요.\n\n**팁**: 엘리베이터를 확인하세요.'
  const mine = passageOf(text, ['경복궁'], ['창덕궁'])
  assert.equal(segmentQuote('parking', mine), '주차장이 좁습니다.')
  assert.equal(segmentQuote('restroom', mine), null)
  assert.equal(segmentQuote('elevator', mine), null)
  assert.equal(segmentQuote('entrance', ['산 중턱에 있는 계단식 마을']), null)
})
test('facilities: a blank is no record, not 없음', () => {
  const none = facilities({})
  for (const k of ['diaper', 'nursing', 'parking', 'restroom']) assert.equal(none[k].state, 'none')
  const f = facilities({ lactationroom: '수유실 있음(1층)', infantsfamilyetc: '유아용 화장실 있음<br>화장실 내 기져귀 교환대 있음', parking: '장애인 주차장 없음', restroom: '장애인 화장실 있음' })
  assert.deepEqual(Object.values(f).map((x) => x.state), ['yes', 'yes', 'no', 'yes'])
  assert.equal(f.diaper.text, '화장실 내 기져귀 교환대 있음')
  assert.equal(facilities({ lactationroom: '수유실 없음' }).nursing.state, 'no')
  assert.equal(facilities({ infantsfamilyetc: '유아 휴게실 있음' }).nursing.state, 'none')
})
test('phone numbers', () => {
  assert.equal(firstPhone('안내 02-3700-3900<br>야간 02-1111-2222'), '02-3700-3900')
  assert.equal(firstPhone('1588-1234'), '1588-1234')
  assert.equal(firstPhone('문의 없음'), '')
})
test('stored site data is consistent', () => {
  const site = JSON.parse(fs.readFileSync(new URL('../data/site.json', import.meta.url), 'utf8'))
  const ids = new Set(site.places.map((p) => p.id))
  assert.equal(ids.size, site.places.length)
  for (const p of site.places) {
    assert.ok(p.answers > 0 && p.questions.length > 0)
    assert.ok(SEGMENTS.filter((s) => p.segments[s.key].text).length >= 3, p.title)
    for (const s of SEGMENTS) {
      const g = p.segments[s.key]
      assert.ok(g.mentions <= p.answers)
      assert.equal(!!g.quote, g.mentions > 0)
      if (!g.text) assert.equal(g.status, 'unknown')
    }
  }
  for (const q of site.questions) for (const id of q.places) assert.ok(ids.has(id))
})
