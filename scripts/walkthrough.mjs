// Uses the built site at 390px the way a person would. Needs `npm run build` and `npm start` first.
//   node scripts/walkthrough.mjs [http://localhost:3000] [folder for screenshots]
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const base = process.argv[2] ?? 'http://localhost:3000'
const shots = process.argv[3]
if (shots) fs.mkdirSync(shots, { recursive: true })
const site = JSON.parse(fs.readFileSync(new URL('../data/site.json', import.meta.url), 'utf8'))
const keys = ['parking', 'entrance', 'elevator', 'restroom']
const stops = (p) => [...keys, 'trail', 'sand'].filter((k) => p.segments[k] && (k !== 'elevator' || p.segments[k].status !== 'unknown')) // as the site does
const st = (p) => stops(p).map((k) => p.segments[k].status)
const LABEL = { parking: '주차장', entrance: '입구', elevator: '엘리베이터', restroom: '화장실', trail: '탐방로', sand: '모래사장' }
const allOk = site.places.find((p) => st(p).length === 4 && st(p).every((s) => s === 'ok'))
const blocked = site.places.find((p) => st(p)[0] === 'ok' && st(p)[1] === 'blocked')
const noLift = site.places.find((p) => p.title === '경복궁')
const unknown = site.places.find((p) => { const s = st(p); const i = s.findIndex((x) => x !== 'ok'); return p.phone && s[i] === 'unknown' && i < s.length - 1 })
const halt = st(unknown).indexOf('unknown') + 1
const haltKey = stops(unknown)[halt - 1]
const facts = (page) => page.locator('.facts').innerText()

const browser = await chromium.launch({ channel: 'msedge' })
let failed = 0
async function check(name, run, options = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, locale: 'ko-KR', ...options })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()) })
  try {
    await run(page, context)
    assert.deepEqual(errors, [])
    console.log('ok   ' + name)
  } catch (e) {
    failed++
    console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n').slice(0, 6).join('\n     '))
    if (shots) await page.screenshot({ path: path.join(shots, `fail-${failed}.png`) }).catch(() => {})
  }
  await context.close()
}
const shot = (page, name, fullPage = false) => shots && page.screenshot({ path: path.join(shots, name + '.png'), fullPage })
const panel = (page) => page.locator('.panel').innerText()
const card = (page) => page.locator('.card').innerText()
const at = (page) => page.getByRole('slider').getAttribute('aria-valuenow')

async function swipe(page, context, dx) {
  const box = await page.getByRole('slider').boundingBox()
  const cdp = await context.newCDPSession(page)
  const y = box.y + box.height * 0.6
  const x0 = dx > 0 ? 60 : 330
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] })
  for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (dx * i) / 8, y }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForTimeout(80)
}

await Promise.all([
  check('home: choose, search, open a place', async (page) => {
    await page.goto(base)
    await page.getByRole('heading', { level: 1, name: 'AI가 추천한 그곳, 바퀴로 끝까지 갈 수 있을까요?' }).waitFor()
    assert.match(await page.locator('.top').innerText(), /막힘없길/)
    await page.getByText('그대의 앞길에 막힘없게 저희가 가볼게요').waitFor()
    assert.match(await page.title(), /^막힘없길: /)
    await page.waitForTimeout(1000)
    await shot(page, '1-home')
    const said = page.locator('.folds details').first()
    assert.equal(await page.locator('.folds details[open]').count(), 0) // folded until asked for
    assert.equal(await page.locator('.found').isVisible(), false)
    await said.locator('summary').tap()
    assert.equal(await page.locator('.found').isVisible(), true)
    await shot(page, '1-home-open', true)
    await said.locator('summary').tap()
    assert.equal(await page.getByRole('searchbox').count(), 0)
    await page.getByRole('link', { name: '휠체어', exact: true }).tap()
    await page.waitForURL(/\/places\/wheelchair$/)
    await page.getByRole('heading', { level: 1, name: '휠체어로 어디에 가나요?' }).waitFor()
    await page.waitForTimeout(500)
    await shot(page, '1-places')
    await page.getByRole('searchbox').fill('없는여행지')
    await page.getByText("'없는여행지'에 맞는 곳이 없습니다").waitFor()
    await shot(page, '2-empty')
    await page.getByRole('searchbox').fill(unknown.title)
    await page.getByRole('link', { name: new RegExp('^' + unknown.title) }).first().tap()
    await page.waitForURL(/\/place\//)
    await page.locator('.scene[aria-label^="휠체어"]').waitFor()
    assert.ok(await page.getByRole('radio', { name: '휠체어' }).isChecked())
    await page.getByRole('link', { name: '다른 여행지 고르기' }).tap()
    await page.waitForURL(/\/places\/wheelchair$/)
    await page.getByRole('link', { name: '유아차, 휠체어 다시 고르기' }).tap()
    await page.getByRole('link', { name: '유아차', exact: true }).tap()
    await page.waitForURL(/\/places\/stroller$/)
  }),
  check('finger: stops at 모름 and cannot be pushed past', async (page, context) => {
    await page.goto(`${base}/place/${unknown.id}?by=stroller`)
    await page.waitForTimeout(400)
    await shot(page, '3-start')
    for (let i = 0; i < 8; i++) await swipe(page, context, 260)
    assert.equal(await at(page), String(halt))
    const t = await panel(page)
    assert.ok(t.includes(LABEL[haltKey])); assert.match(t, /모름/); assert.match(t, /알 수 없습니다/)
    assert.match(t, new RegExp(`답변 ${unknown.answers}편 중 이 구간을 말한 답변 ${unknown.segments[haltKey].mentions}편`))
    assert.match(t, /출처: GenRank\.com/); assert.match(t, /측정 주/); assert.match(t, /방문 전 전화로 확인하세요/)
    assert.equal(await page.locator('.panel a[href^="tel:"]').getAttribute('href'), 'tel:' + unknown.phone.replace(/-/g, ''))
    await page.waitForTimeout(1000)
    await shot(page, '4-unknown')
    await page.getByRole('button', { name: '다음 구간 기록만 보기' }).tap()
    await page.waitForTimeout(1000)
    assert.match(await panel(page), /기록만 보고 있습니다/)
    await shot(page, '5-reading')
    await swipe(page, context, -260)
    assert.ok(Number(await at(page)) <= halt)
  }),
  check('buttons: stops at 막힘', async (page) => {
    await page.goto(`${base}/place/${blocked.id}?by=wheelchair`)
    const go = page.getByRole('button', { name: '앞으로 밀기' })
    await go.tap(); await go.tap()
    await page.waitForTimeout(1000)
    assert.equal(await at(page), '2')
    assert.match(await panel(page), /막힘[\s\S]*여기서 막혔습니다/)
    await shot(page, '6-blocked')
    await shot(page, '7-blocked-full', true)
    assert.equal(await go.count(), 0)
  }),
  check('keyboard: a fully recorded place, end to end', async (page) => {
    await page.goto(`${base}/place/${allOk.id}`)
    await page.getByRole('slider').focus()
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
    assert.equal(await at(page), '4')
    assert.match(await card(page), /네 구간을 모두 봤습니다/)
    assert.match(await card(page), /전화로 물을 것[\s\S]*다른 추천지/)
    await page.waitForTimeout(1000)
    await shot(page, '8-done')
    const more = page.locator('.card details')
    assert.equal(await more.getAttribute('open'), null) // folded until asked for
    assert.equal(await more.locator('.rows, p').first().isVisible(), false)
    await more.locator('summary').click()
    assert.equal(await more.locator('.rows, p').first().isVisible(), true)
    await more.scrollIntoViewIfNeeded()
    await shot(page, '8-done-open')
    await page.getByRole('slider').focus()
    await page.keyboard.press('ArrowLeft'); assert.equal(await at(page), '3')
    await page.keyboard.press('Home'); assert.equal(await at(page), '0')
  }),
  check('keyboard: 모름 is not passed by the arrow key', async (page) => {
    await page.goto(`${base}/place/${unknown.id}`)
    await page.getByRole('slider').focus()
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
    assert.equal(await at(page), String(halt))
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    assert.equal(await at(page), String(halt + 1))
  }),
  check('내가 확인함: joins the gap, stays on this device, can be undone', async (page) => {
    const url = `${base}/place/${unknown.id}?by=stroller`
    const go = page.getByRole('button', { name: '앞으로 밀기' })
    const reach = async () => { await page.goto(url); for (let i = 0; i < halt; i++) await go.tap() }
    await reach()
    assert.equal(await go.count(), 0)
    await page.getByRole('button', { name: '내가 확인함으로 잇기' }).tap()
    assert.match(await panel(page), /내가 확인함[\s\S]*이 기기에만 저장/)
    await page.waitForTimeout(1000)
    await page.evaluate(() => scrollTo(0, 0))
    await shot(page, '13-mine')
    await reach()
    assert.match(await panel(page), /내가 확인함/)
    while (await go.count()) await go.tap()
    assert.match(await card(page), /내가 확인함/)
    await page.getByRole('radio', { name: '휠체어' }).tap() // a stroller check says nothing about a wheelchair
    for (let i = 0; i < halt; i++) await go.tap()
    assert.match(await panel(page), /모름/)
    await reach()
    await page.getByRole('button', { name: '확인 표시 지우기' }).tap()
    assert.match(await panel(page), /모름[\s\S]*알 수 없습니다/)
  }),
  check('노란 다리: only where the user confirmed, also over 막힘', async (page) => {
    const bridges = () => page.locator('.world .bridge').count()
    const go = page.getByRole('button', { name: '앞으로 밀기' })
    await page.goto(`${base}/place/${allOk.id}`)
    assert.equal(await bridges(), 0)
    await page.goto(`${base}/place/${blocked.id}?by=wheelchair`)
    assert.equal(await bridges(), 0)
    await go.tap(); await go.tap()
    await page.getByRole('button', { name: '내가 확인함으로 잇기' }).tap()
    assert.equal(await bridges(), 1)
    assert.match(await panel(page), /막힘으로 볼 기록이 있고/)
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(1000)
    await shot(page, '14-bridge')
    for (let i = 0; i < 4 && (await go.count()); i++) await go.tap()
    if (await page.locator('.card').count()) assert.match(await card(page), /내가 확인함 \(기록은 막힘\)/)
  }),
  check('facilities follow the mode; no elevator record is not a stop', async (page) => {
    await page.goto(`${base}/place/${noLift.id}?by=stroller`)
    assert.match(await facts(page), /기저귀교환대[\s\S]*수유실/)
    assert.doesNotMatch(await facts(page), /장애인/)
    await page.waitForTimeout(1000)
    await shot(page, '10-stroller-facts')
    await page.getByRole('radio', { name: '휠체어' }).tap()
    assert.match(await facts(page), /장애인 주차구역[\s\S]*장애인 화장실/)
    assert.doesNotMatch(await facts(page), /수유실/)
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300)
    await shot(page, '11-wheelchair-facts')
    await page.getByRole('slider').focus()
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
    assert.equal(await at(page), '3')
    assert.match(await card(page), /세 구간을 모두 봤습니다/)
    await page.locator('#records').scrollIntoViewIfNeeded()
    await shot(page, '12-full', true)
  }),
  check('explore: from the search page, ten places, the rest, a region', async (page) => {
    const counted = JSON.parse(fs.readFileSync(new URL('../data/facts.json', import.meta.url), 'utf8')).weeks
    const total = (p) => counted.reduce((n, w) => n + (w.named[p.id] ?? 0), 0)
    const inOrder = (list) => [...list].sort((a, b) => total(b) - total(a) || a.title.localeCompare(b.title, 'ko'))
    await page.goto(`${base}/places/stroller`)
    await page.getByRole('link', { name: '놀러 갈 곳 찾기' }).tap()
    await page.getByRole('heading', { level: 1, name: '혹시 놀러 갈 곳을 찾고 있나요?' }).waitFor()
    const rows = page.locator('.explore > li')
    const read = () => rows.evaluateAll((all) => all.map((li) => [li.querySelector('.named a').textContent, li.querySelector('.named strong').textContent]))
    const want = (list) => inOrder(list).map((p) => [p.title, total(p) + '편'])
    assert.deepEqual(await read(), want(site.places))
    assert.equal(await rows.filter({ visible: true }).count(), 10)
    for (const t of await rows.allInnerTexts()) if (t) { assert.match(t, /막힘|모름|막힌 기록 없음|입구까지만 확인됨/); assert.match(t, /출처: GenRank\.com/); assert.match(t, /측정 주/) }
    const words = await page.locator('main').innerText()
    assert.match(words, /AI 답변에 나온 횟수이며 인기나 품질 순위가 아닙니다/)
    assert.doesNotMatch(words, /베스트|갈 수 있어요/)
    await page.waitForTimeout(500)
    await shot(page, '15-explore')
    await page.locator('main details summary').tap()
    assert.equal(await rows.filter({ visible: true }).count(), site.places.length)
    await page.getByRole('navigation', { name: '지역' }).getByRole('link', { name: '충남' }).tap()
    await page.getByRole('heading', { level: 1, name: '충남에서 놀러 갈 곳을 찾고 있나요?' }).waitFor()
    assert.deepEqual(await read(), want(site.places.filter((p) => p.sido === '충청남도')))
    await shot(page, '16-explore-region', true)
    await rows.first().getByRole('link').first().tap()
    await page.waitForURL(/\/place\//)
  }),
  check('한라산, 아차산, 해변: the road goes on after the entrance and stops at 모름', async (page) => {
    const long = (p) => p.segments.trail ?? p.segments.sand
    const beach = site.places.find((p) => p.segments.sand && !p.segments.sand.text && st(p).filter((s) => s !== 'ok').length === 1)
    for (const [name, p, note] of [
      ['17-hallasan', site.places.find((p) => p.title === '한라산'), /입구까지의 기록만 있어요/],
      ['18-achasan', site.places.find((p) => p.title === '아차산'), /기록은 일부뿐[\s\S]*무장애 숲길 있음/],
      ['19-beach', beach, /입구까지의 기록만 있어요/],
    ]) {
      if (!p) continue
      await page.goto(`${base}/place/${p.id}?by=wheelchair`)
      await page.getByRole('slider').focus()
      for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowRight')
      assert.equal(await at(page), String(stops(p).length))
      assert.match(await panel(page), /(탐방로|모래사장)\s*모름/)
      assert.match(await panel(page), note)
      assert.equal(await page.locator('.card').count(), 0)
      await page.waitForTimeout(1000)
      await shot(page, name)
      await page.goto(`${base}/places/wheelchair`)
      await page.getByRole('searchbox').fill(p.title)
      assert.match(await page.locator('.rows a').first().innerText(), /입구까지만 확인됨/)
    }
    const barred = new Set(site.places.filter(long).map((p) => `/place/${p.id}`))
    for (const p of site.places) {
      const html = await (await page.request.get(`${base}/place/${p.id}`)).text()
      const part = html.slice(html.indexOf('id="others"'), html.indexOf('id="records"'))
      for (const [, href] of part.matchAll(/href="(\/place\/\d+)"/g)) assert.ok(!barred.has(href), `${p.title}: ${href}`)
    }
  }),
  check('API error and slow answer are shown', async (page) => {
    await page.route('**/api/status', async (r) => { await new Promise((f) => setTimeout(f, 4500)); await r.fulfill({ status: 500, body: '' }) })
    await page.goto(`${base}/question/${site.questions[0].slug}`)
    await page.getByText('응답이 늦어지고 있습니다').waitFor()
    await page.getByText('확인하지 못했습니다').waitFor()
    await shot(page, '9-question', true)
  }),
  check('live week check answers', async (page) => {
    await page.goto(base)
    await page.getByText(/더 새로운 측정은 없습니다|새로 측정되었습니다/).waitFor({ timeout: 15000 })
  }),
  check('layout: no sideways scroll, text 16px or more, touch targets', async (page) => {
    for (const p of ['/', '/places/stroller', '/explore', '/explore/%EC%B6%A9%EB%82%A8', `/place/${blocked.id}`, `/place/${unknown.id}`, `/question/${site.questions[0].slug}`, '/place/0']) {
      await page.goto(base + p)
      const r = await page.evaluate(() => {
        const small = [...document.querySelectorAll('body *')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 16 && !e.closest('script,style')).map((e) => e.tagName + e.textContent.slice(0, 20))
        const low = [...document.querySelectorAll('button,.button,.modes label,.modes a,.chosen a,.regions a,.unsure a,.named a,.rows a,summary')].filter((e) => { const b = e.getBoundingClientRect(); return b.height && b.height < 44 }).map((e) => e.textContent.slice(0, 20))
        return { over: document.documentElement.scrollWidth - innerWidth, small, low }
      })
      assert.deepEqual(r, { over: 0, small: [], low: [] }, p)
    }
  }),
  check('first HTML, metadata, share images (scripts off)', async (page, context) => {
    for (const p of ['/', '/places/stroller', '/places/wheelchair', '/explore', '/explore/%EC%B6%A9%EB%82%A8', `/place/${unknown.id}`, `/question/${site.questions[0].slug}`]) {
      const res = await context.request.get(base + p)
      const html = await res.text()
      assert.equal(res.status(), 200)
      assert.doesNotMatch(html, /noindex/); assert.equal(res.headers()['x-robots-tag'], undefined)
      for (const m of [/<title>[^<]+<\/title>/, /<meta name="description" content="[^"]+"/, /<meta property="og:image" content="[^"]+"/, /출처: GenRank\.com/, /한국관광공사/, /방문 전 전화로 확인하세요/, /측정 주/]) assert.match(html, m, p)
      const image = await context.request.get(base + new URL(html.match(/<meta property="og:image" content="([^"]+)"/)[1].replaceAll('&amp;', '&')).pathname)
      assert.equal(image.headers()['content-type'], 'image/png')
      if (shots) fs.writeFileSync(path.join(shots, `og-${/^\/(places|explore)\//.test(p) ? decodeURIComponent(p.slice(1)).replace('/', '-') : p.split('/')[1] || 'home'}.png`), await image.body())
    }
    await page.goto(`${base}/place/${unknown.id}`)
    assert.match(await page.locator('.records').innerText(), new RegExp(unknown.segments.parking.text.slice(0, 10)))
    for (const p of ['/place/0', '/explore/none']) assert.equal((await context.request.get(base + p)).status(), 404)
  }, { javaScriptEnabled: false }),
])
await browser.close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
