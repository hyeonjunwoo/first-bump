// Builds data/site.json, the only data file the site reads.
//   npm run update-data                  asks GenRank for a new measured week; does nothing if there is none
//   npm run update-data -- --build-only  rebuilds from the stored responses, no calls
//   npm run update-data -- --refresh-tour  also downloads the tourism records again
// Raw responses are kept in data/raw (not in git) and are never requested twice.
import fs from 'node:fs'
import path from 'node:path'
import { classify, facilities, passageOf, segmentQuote, SEGMENTS, firstPhone } from './rules.mjs'
import { TERMS, countTerms, excerpts, plain } from './answers.mjs'

const root = path.resolve(import.meta.dirname, '..')
const raw = path.join(root, 'data', 'raw')
const siteFile = path.join(root, 'data', 'site.json')
const factsFile = path.join(root, 'data', 'facts.json')
const args = new Set(process.argv.slice(2))
const offline = args.has('--build-only')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''))
const lines = (f) => fs.readFileSync(path.join(root, 'scripts', f), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l && !l.startsWith('#'))

const env = { ...process.env }
if (fs.existsSync(path.join(root, '.env.local'))) {
  for (const l of fs.readFileSync(path.join(root, '.env.local'), 'utf8').split(/\r?\n/)) {
    const m = l.match(/^\s*(\w+)\s*=\s*(.+?)\s*$/)
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}

function save(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file + '.part', text)
  fs.renameSync(file + '.part', file)
}

let gap = 6500 // 10 a minute, until the response headers say the key allows more
let last = 0
async function genrank(route, name, { fresh = false } = {}) {
  const file = path.join(raw, 'genrank', name + '.json')
  if (!fresh && fs.existsSync(file)) return readJson(file)
  if (offline) throw new Error(`저장된 응답이 없습니다: ${name}`)
  if (!env.GENRANK_API_KEY) throw new Error('.env.local에 GENRANK_API_KEY가 없습니다.')
  await sleep(Math.max(0, last + gap - Date.now()))
  last = Date.now()
  const res = await fetch('https://www.genrank.com/api/v2/' + route, {
    headers: { Authorization: `Bearer ${env.GENRANK_API_KEY}` }, signal: AbortSignal.timeout(60000),
  })
  const perMinute = Number(res.headers.get('x-ratelimit-limit'))
  if (perMinute) gap = Math.ceil(60000 / perMinute) + 300
  const text = await res.text()
  if (!res.ok) throw new Error(`GenRank ${res.status} ${route}: ${text.slice(0, 200)}`)
  save(file, text)
  return JSON.parse(text)
}

async function tour(op, query, name, { fresh = false } = {}) {
  const file = path.join(raw, 'tour', name + '.json')
  if (!fresh && fs.existsSync(file)) return readJson(file)
  if (offline) return null
  if (!env.TOUR_API_KEY) throw new Error('.env.local에 TOUR_API_KEY가 없습니다.')
  const q = new URLSearchParams({ serviceKey: env.TOUR_API_KEY, MobileOS: 'ETC', MobileApp: 'WebApp', _type: 'json', ...query })
  for (let attempt = 1; ; attempt++) {
    await sleep(400) // the API refuses bursts
    let res, text
    try {
      res = await fetch(`https://apis.data.go.kr/B551011/KorWithService2/${op}?${q}`, { signal: AbortSignal.timeout(60000) })
      text = await res.text()
    } catch (e) {
      // the server sometimes drops a connection; the message is not printed because it can hold the URL
      if (attempt <= 3) { await sleep(3000); continue }
      throw new Error(`한국관광공사 연결 실패: ${op}`)
    }
    if (!res.ok || !/"resultCode"\s*:\s*"0000"/.test(text)) throw new Error(`한국관광공사 ${res.status} ${op}: ${text.replaceAll(env.TOUR_API_KEY, '<hidden>').slice(0, 200)}`)
    save(file, text)
    return JSON.parse(text)
  }
}
const items = (j) => [].concat(j?.response?.body?.items?.item ?? [])

// ---------- names ----------
const strip = (s) => s.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').trim()
const norm = (s) => strip(s).replace(/[^\p{L}\p{Nd}]/gu, '').toLowerCase()
const SHORT = { 충청북도: '충북', 충청남도: '충남', 전라남도: '전남', 전라북도: '전북', 전북특별자치도: '전북', 경상북도: '경북', 경상남도: '경남' }

function regionWords(list) {
  const set = new Set()
  for (const t of list) {
    const w = t.addr1.split(/\s+/)
    if (w.length < 2) continue
    set.add(w[0])
    if (SHORT[w[0]]) set.add(SHORT[w[0]])
    const base = w[0].replace(/(특별자치도|특별자치시|특별시|광역시|도)$/, '')
    if (base.length >= 2) set.add(base)
    for (const x of w.slice(1, 3)) {
      if (!/^[가-힣]{2,}[시군구]$/.test(x)) continue
      set.add(x)
      if (x.length > 2) set.add(x.slice(0, -1))
    }
  }
  return set
}
function splitRegion(name, regions) {
  const w = strip(name).split(/\s+/)
  const r = []
  while (w.length > 1 && regions.has(w[0])) r.push(w.shift())
  return { regions: r, core: norm(w.join('')) }
}
const variants = (n) =>
  n.endsWith('해수욕장') ? [n, n.slice(0, -4) + '해변'] : n.endsWith('해변') ? [n, n.slice(0, -2) + '해수욕장'] : [n]

// Same rules as the "sure" pairs of scripts/match.ps1: one candidate of that name and no region conflict.
function makeMatcher(list) {
  const regions = regionWords(list)
  const index = new Map()
  for (const t of list) {
    for (const k of new Set([norm(t.title), splitRegion(t.title, regions).core])) {
      if (k.length < 2) continue
      if (!index.has(k)) index.set(k, [])
      index.get(k).push(t)
    }
  }
  const doubtful = new Set(lines('review.txt').map((l) => l.split('|')[0]))
  return (name) => {
    const full = norm(name)
    if (regions.has(name) || regions.has(full) || doubtful.has(name)) return null
    const sp = splitRegion(name, regions)
    const hit = new Map()
    for (const k of new Set([...variants(full), ...variants(sp.core)])) {
      if (k.length >= 2) for (const t of index.get(k) ?? []) hit.set(t.contentid, t)
    }
    const found = [...hit.values()].filter((t) => sp.regions.every((r) => t.addr1.includes(r)))
    return found.length === 1 ? found[0] : null
  }
}

// ---------- main ----------
const stored = fs.existsSync(siteFile) ? readJson(siteFile) : null
const runs = (await genrank('runs?language=ko&weeks=26', 'runs', { fresh: !offline })).runs
const week = runs
  .filter((r) => r.scope === 'national' && r.status === 'completed' && r.questions_total > 1000)
  .map((r) => r.week_start).sort().at(-1)
console.log('최신 측정 주:', week, '/ 저장된 주:', stored?.week ?? '없음')
if (stored?.week === week && !offline && !args.has('--refresh-tour') && !args.has('--force')) {
  console.log('새 측정 주가 없어 그대로 둡니다.')
  process.exit(0)
}

const list = []
const refresh = { fresh: args.has('--refresh-tour') }
for (let p = 1, pages = 1; p <= pages; p++) {
  const j = await tour('areaBasedList2', { numOfRows: 1000, pageNo: p, arrange: 'A' }, `list_p${p}`, refresh)
  if (!j) throw new Error('여행지 목록이 저장되어 있지 않습니다.')
  pages = Math.ceil(j.response.body.totalCount / 1000)
  list.push(...items(j))
}
const sights = list.filter((t) => ['12', '14', '28', '38'].includes(t.contenttypeid))
const match = makeMatcher(sights)

const places = new Map()
const questions = []
const responses = []
let answersTotal = 0
for (const slug of lines('questions.txt')) {
  const j = await genrank(`questions/${slug}/results?language=ko&week=${week}`, `answers/${week}/${slug}`)
  const answers = j.responses.filter((r) => r.status === 'ok' && r.response_text)
  answersTotal += answers.length
  responses.push(...j.responses)
  const q = { slug, text: j.question.text, answers: answers.length, places: new Set() }
  for (const r of answers) {
    const here = new Map()
    for (const e of r.entities) {
      const t = match(e.name)
      if (!t) continue
      if (!here.has(t.contentid)) here.set(t.contentid, { t, names: new Set(), entities: [] })
      here.get(t.contentid).names.add(e.name)
      here.get(t.contentid).entities.push(e)
    }
    for (const [id, h] of here) {
      if (!places.has(id)) places.set(id, { t: h.t, slugs: new Map(), answers: [], questions: new Set() })
      const p = places.get(id)
      for (const e of h.entities) p.slugs.set(e.slug, (p.slugs.get(e.slug) ?? 0) + 1)
      p.questions.add(slug)
      q.places.add(id)
      const others = r.entities.filter((e) => !h.names.has(e.name)).map((e) => e.name)
      p.answers.push({ model: r.model_id, question: slug, passage: passageOf(r.response_text, [...h.names, strip(h.t.title)], others), names: [...h.names, strip(h.t.title)], full: r.response_text })
    }
  }
  questions.push(q)
}

const out = []
let checked = 0
for (const [id, p] of places) {
  const d = items(await tour('detailWithTour2', { contentId: id }, `detail/${id}`, refresh))[0]
  if (!d) continue
  checked++
  const filled = SEGMENTS.filter((s) => (d[s.field] ?? '').trim()).length
  if (filled < 3) continue
  const intro = items(await tour('detailIntro2', { contentId: id, contentTypeId: p.t.contenttypeid }, `intro/${id}`, refresh))[0]
  const contact = intro ? Object.entries(intro).filter(([k]) => k.startsWith('infocenter')).map(([, v]) => v).find(Boolean) : ''
  const segments = {}
  for (const s of SEGMENTS) {
    const quotes = p.answers
      .map((a) => ({ model: a.model, question: a.question, text: segmentQuote(s.key, a.passage) }))
      .filter((x) => x.text)
    segments[s.key] = { ...classify(s.key, d[s.field] ?? ''), mentions: quotes.length, quote: quotes[0] ?? null }
  }
  const road = excerpts(p.answers, [...new Set(p.answers.flatMap((a) => a.names))], SEGMENTS.length)
  for (const r of road) {
    // nothing may be on the road that no answer said
    const said = p.answers.some((a) => a.model === r.model && a.question === r.question && a.full.split(/\r?\n/).some((l) => l.split('|').some((c) => plain(c).includes(r.text.replace(/…$/, '')) || c.split(/(?<=[.!?])\s+/).some((s) => plain(s).includes(r.text.replace(/…$/, ''))))))
    if (!said) throw new Error(`답변에 없는 문장입니다: ${p.t.title}: ${r.text}`)
  }
  const clean = (v) => (v ?? '').replace(/<br\s*\/?>/g, ' ').replace(/_무장애 편의시설/g, '').replace(/\s+/g, ' ').trim()
  out.push({
    id, title: p.t.title.replace(/\s*\[[^\]]*\]/g, '').trim(), address: p.t.addr1, sido: p.t.addr1.split(/\s+/)[0],
    phone: firstPhone(contact), genrankSlug: [...p.slugs].sort((a, b) => b[1] - a[1])[0][0],
    answers: p.answers.length, questions: [...p.questions], segments, road,
    facilities: facilities(d), stroller: clean(d.stroller), wheelchair: clean(d.wheelchair),
  })
}
out.sort((a, b) => a.title.localeCompare(b.title, 'ko'))
const kept = new Set(out.map((p) => p.id))
const detailDir = path.join(raw, 'tour', 'detail')
const tourDate = new Date(Math.max(...fs.readdirSync(detailDir).map((f) => fs.statSync(path.join(detailDir, f)).mtimeMs)))
const site = {
  week, answersTotal,
  tourCheckedAt: tourDate.toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }),
  questions: questions.map((q) => ({ ...q, places: [...q.places].filter((id) => kept.has(id)) })).filter((q) => q.places.length),
  places: out,
}
if (!out.length) throw new Error('여행지가 0곳입니다. 저장 자료를 바꾸지 않았습니다.')
if (stored && out.length < stored.places.length / 2) throw new Error(`여행지가 ${stored.places.length}곳에서 ${out.length}곳으로 크게 줄었습니다. 저장 자료를 바꾸지 않았습니다.`)

// Counts of the last four measured weeks. Older weeks are kept from the file, or counted from stored responses.
const weeks = new Map((fs.existsSync(factsFile) ? readJson(factsFile).weeks : []).map((w) => [w.week, w]))
const answersDir = path.join(raw, 'genrank', 'answers')
for (const w of fs.readdirSync(answersDir).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d) && d < week)) {
  const files = lines('questions.txt').map((s) => path.join(answersDir, w, s + '.json'))
  if (files.every((f) => fs.existsSync(f))) weeks.set(w, { week: w, ...countTerms(files.flatMap((f) => readJson(f).responses)) })
}
weeks.set(week, { week, ...countTerms(responses) })
const facts = { questions: lines('questions.txt').length, weeks: [...weeks.values()].sort((a, b) => (a.week < b.week ? 1 : -1)).slice(0, 4) }
const sum = (f) => facts.weeks.reduce((n, w) => n + f(w), 0)
const readme = path.join(root, 'README.md')
const line = `여행지를 추천한 AI 답변 ${sum((w) => w.answers).toLocaleString('en-US')}편 중 "장애인 화장실"을 말한 답변은 ${sum((w) => w.counts.restroom)}편이었습니다.`
const page = fs.readFileSync(readme, 'utf8')
if (!/<!-- fact -->[\s\S]*?<!-- \/fact -->/.test(page)) throw new Error('README.md에 fact 자리가 없습니다.')

save(siteFile, JSON.stringify(site, null, 1))
save(factsFile, JSON.stringify(facts, null, 1))
save(readme, page.replace(/<!-- fact -->[\s\S]*?<!-- \/fact -->/, () => `<!-- fact -->\n**${line}**\n<!-- /fact -->`))
console.log(line, facts.weeks.map((w) => w.week).join(', '))
for (const t of TERMS) console.log(' ', t.label, sum((w) => w.counts[t.key]))
console.log('길에 놓을 문장이 없는 곳:', out.filter((p) => !p.road.length).length)
console.log(`답변 ${answersTotal}편, 이름이 같은 곳 ${places.size}곳(기록 확인 ${checked}), 3개 이상 기록 ${out.length}곳, 질문 ${site.questions.length}개`)
console.log('전화번호 없음:', out.filter((p) => !p.phone).length)
for (const k of ['diaper', 'nursing', 'parking', 'restroom']) {
  const c = { yes: 0, no: 0, unclear: 0, none: 0 }
  for (const p of out) c[p.facilities[k].state]++
  console.log('시설', k, c)
}
for (const s of SEGMENTS) {
  const c = { ok: 0, blocked: 0, unknown: 0 }
  let m = 0
  for (const p of out) { c[p.segments[s.key].status]++; m += p.segments[s.key].mentions }
  console.log(s.label, c, '말한 답변', m)
}
