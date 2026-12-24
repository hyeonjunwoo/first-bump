'use client'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import type { Mode, Place, RoadText, Segment, SegmentKey, Shown } from '@/lib/types'
import { ASK, FACILITIES, FACILITY_WORD, MODE_WORD, SHOWN_WORD, TOUR_SOURCE, askSentence, dateWords, genrankQuestion, modelName } from '@/lib/text'
import { ModePicker } from './Chooser'
import { Mark } from './Mark'
import { FRONT, VIEW, vehicle } from './Vehicle'

type Stop = Segment & { key: SegmentKey; label: string }
type Props = {
  id: string; title: string; road: RoadText[]; others: { id: string; title: string }[]
  facilities: Place['facilities']; segments: Stop[]; answers: number; phone: string; week: string; genrank: string
  strollerNote: string; wheelchairNote: string
}
type Checked = Partial<Record<SegmentKey, string>> // section -> the day the user confirmed it

const GROUND = 210
const STEP = 24 // drawn height of 막힘; a symbol, not a measured height
const LETTER = 26
const INK = '#3D3420'
const BRIDGE = 200
const SPEED = 1.5 // px of road for each px the finger moves

const cut = (t: string, max: number) => {
  if (t.length <= max) return t
  const at = t.lastIndexOf(' ', max)
  return t.slice(0, at > max / 2 ? at : max).replace(/[\s,·:(…]+$/, '') + '…'
}
// The letters are the road surface, so their width has to be known before drawing.
const widthOf = (t: string) => Math.round([...t].reduce((w, c) => w + (/[ㄱ-힣]/.test(c) ? 0.87 : /\s/.test(c) ? 0.25 : /[A-Z0-9]/.test(c) ? 0.65 : 0.5), 0) * LETTER)

type Text = { from: number; width: number; words: string; model: string }
type Zone = { stop: Stop; shown: Shown; from: number; width: number; mid: number; at: number; words?: Text }

function layout(segments: Stop[], shown: Shown[], road: RoadText[], front: number) {
  const texts: Text[] = []
  const zones: Zone[] = []
  let x = road.length ? -70 : 0 // the first letters lie under the wheels already
  const say = (r: { text: string; model: string }) => {
    const words = cut(r.text, 28)
    const t = { from: x, width: widthOf(words), words, model: modelName(r.model) }
    texts.push(t)
    x += t.width + 16
  }
  segments.forEach((stop, i) => {
    if (road[i]) say(road[i])
    else x += i ? 56 : 120
    const s = shown[i]
    if (s === 'ok' && stop.quote) {
      const from = x
      say(stop.quote)
      const width = x - from
      zones.push({ stop, shown: s, from, width, mid: from + width / 2, at: from + width / 2 })
    } else {
      const width = s === 'blocked' ? 70 : BRIDGE
      const mid = x + width / 2
      // the vehicle stands on a bridge, but waits in front of a step or a gap
      zones.push({ stop, shown: s, from: x, width, mid, at: s === 'ok' || s === 'mine' ? mid : x - front })
      x += width + 16
    }
  })
  return { texts, zones, end: x }
}

export function WheelRoad({ id, title, road, others, facilities, segments, answers, phone, week, genrank, strollerNote, wheelchairNote }: Props) {
  const last = segments.length
  const [mode, setMode] = useState<Mode>('stroller')
  const [pos, setPos] = useState(0) // 0 is the start, 1..last are the stops
  const [seen, setSeen] = useState(0) // stops up to here may be passed although blocked or unknown
  const [checked, setChecked] = useState<Checked>({})
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ x: number; y: number; at: number } | null>(null)
  const scene = useRef<HTMLDivElement>(null)

  const store = (m: Mode) => `checked:${id}:${m}`
  const load = (m: Mode): Checked => { try { return JSON.parse(localStorage.getItem(store(m)) ?? '{}') } catch { return {} } }
  const use = (m: Mode) => { setMode(m); setChecked(load(m)); setPos(0); setSeen(0) }
  useEffect(() => {
    const by = new URLSearchParams(window.location.search).get('by') ?? sessionStorage.getItem('mode')
    use(by === 'wheelchair' ? 'wheelchair' : 'stroller')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  const pick = (m: Mode) => { use(m); sessionStorage.setItem('mode', m) }
  const confirm = (key: SegmentKey, yes: boolean) => {
    const next = { ...checked }
    if (yes) next[key] = new Date().toLocaleDateString('sv-SE')
    else delete next[key]
    setChecked(next)
    try { localStorage.setItem(store(mode), JSON.stringify(next)) } catch { /* private mode: kept until the page closes */ }
  }

  // Keep the browser from also reading a sideways push as its own gesture, which swallowed the next tap.
  useEffect(() => {
    const el = scene.current
    const hold = (e: TouchEvent) => {
      const d = drag.current
      const t = e.touches[0]
      if (d && e.cancelable && Math.abs(t.clientX - d.x) >= Math.abs(t.clientY - d.y)) e.preventDefault()
    }
    el?.addEventListener('touchmove', hold, { passive: false })
    return () => el?.removeEventListener('touchmove', hold)
  }, [])

  // Only an unknown section can be confirmed by the user; a record of 막힘 stays 막힘.
  const shown: Shown[] = segments.map((s) => (s.status === 'unknown' && checked[s.key] ? 'mine' : s.status))
  const passable = (i: number) => shown[i] === 'ok' || shown[i] === 'mine'
  const front = FRONT[mode]
  const shownKey = shown.join()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { texts, zones, end } = useMemo(() => layout(segments, shown, road, front), [segments, shownKey, road, front])
  const points = [0, ...zones.map((z) => z.at)]
  const xAt = (p: number) => { const i = Math.min(last - 1, Math.floor(p)); return points[i] + (p - i) * (points[i + 1] - points[i]) }
  const posAt = (x: number) => {
    if (x <= 0) return 0
    for (let i = 0; i < last; i++) if (x < points[i + 1]) return i + (x - points[i]) / (points[i + 1] - points[i])
    return last
  }

  // The vehicle can never roll past the first blocked or unknown stop that has not been read.
  const wall = segments.findIndex((_, i) => !passable(i) && i + 1 > seen)
  const limit = wall === -1 ? last : wall + 1
  const clamp = (n: number) => Math.min(limit, Math.max(0, n))

  const here = Math.floor(pos + 0.05)
  const stop = here > 0 ? segments[here - 1] : null
  const state = here > 0 ? shown[here - 1] : 'ok'
  const atStop = stop !== null && Math.abs(pos - here) <= 0.05
  const halted = atStop && here > seen && !passable(here - 1)
  const readingOnly = segments.some((_, i) => !passable(i) && i + 1 < pos - 0.05)
  const done = atStop && here === last && !halted

  const step = (d: 1 | -1) => setPos((p) => clamp(d > 0 ? Math.floor(p + 0.05) + 1 : Math.ceil(p - 0.05) - 1))
  const readOn = () => { setSeen(here); if (here < last) setPos(here + 1) }
  const restart = () => { setSeen(0); setPos(0) }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') step(1)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') step(-1)
    else if (e.key === 'Home') setPos(0)
    else return
    e.preventDefault()
  }
  const release = () => {
    if (!drag.current) return
    drag.current = null
    setDragging(false)
    setPos((p) => (Math.abs(p - Math.round(p)) < 0.15 ? clamp(Math.round(p)) : p))
  }

  const x = xAt(pos)
  const move = dragging ? 'none' : 'transform 0.9s ease-out'
  const note = mode === 'stroller' ? strollerNote : wheelchairNote
  const call = phone
    ? <a className="button" href={`tel:${phone.replace(/-/g, '')}`}>{phone} 전화 걸기</a>
    : <p>등록된 전화번호가 없습니다.</p>
  const toAsk = [
    ...segments.flatMap((s, i) => (shown[i] === 'blocked' || shown[i] === 'unknown' ? [ASK[s.key][shown[i]]] : [])),
    ...(mode === 'stroller' ? FACILITIES.stroller.filter((f) => facilities[f.key].state !== 'yes').map((f) => f.ask) : []),
  ]
  const say = (r: RoadText) => (
    <blockquote>
      {r.text}
      <footer>{modelName(r.model)}의 답변. <a href={genrankQuestion(r.question)}>출처: GenRank.com</a>, 측정 주 {dateWords(week)}</footer>
    </blockquote>
  )

  return (
    <section aria-label="바퀴 밀어 보기">
      <dl className="facts" aria-label={`${MODE_WORD[mode]} 이용 시설`}>
        {FACILITIES[mode].map((f) => (
          <div key={f.key}><dt>{f.label}</dt><dd className="state">{FACILITY_WORD[facilities[f.key].state]}</dd></div>
        ))}
      </dl>
      <p className="small">출처: <a href={TOUR_SOURCE}>한국관광공사</a>. 방문 전 전화로 확인하세요. <a href="#records">위치와 자세한 기록</a></p>
      <div
        ref={scene} className="scene" role="slider" tabIndex={0} aria-label={`${MODE_WORD[mode]} 바퀴`}
        aria-valuemin={0} aria-valuemax={last} aria-valuenow={here} aria-valuetext={stop ? `${stop.label}, ${SHOWN_WORD[state]}` : '출발 전'}
        onKeyDown={onKey}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, at: x }; setDragging(true) }}
        onPointerMove={(e) => { if (drag.current) setPos(clamp(posAt(drag.current.at + (e.clientX - drag.current.x) * SPEED))) }}
        onPointerUp={release} onPointerCancel={release}
      >
        <svg className="world" width={end + 1600} height="290" aria-hidden="true" style={{ transform: `translateX(${-x - 800}px)`, transition: move }}>
          <g transform="translate(800 0)" fill={INK} fontWeight="700" fontSize="16">
            <rect x={-800} y={GROUND} width={end + 1600} height="80" fill="#FFF6D6" />
            {texts.map((t) => (
              <Fragment key={t.from}>
                <text x={t.from} y={GROUND + LETTER * 0.8} fontSize={LETTER} fontWeight="800" textLength={t.width} lengthAdjust="spacing">{t.words}</text>
                <text x={t.from} y={GROUND + 52} fontWeight="400">{t.model}의 답변</text>
              </Fragment>
            ))}
            {zones.map((z) => {
              const spoken = z.shown === 'ok' && z.stop.quote
              const right = z.from + z.width
              return (
                <g key={z.stop.key} textAnchor="middle">
                  <text x={z.mid} y="36" fontSize="18">{z.stop.label}</text>
                  <path d={`M${z.mid} 46V58`} stroke={INK} strokeWidth="2" />
                  {!spoken && z.shown !== 'blocked' && <rect x={z.from} y={GROUND - 2} width={z.width} height="82" fill="#FFFFFF" />}
                  {!spoken && z.shown === 'ok' && (
                    <>
                      <rect x={z.from - 10} y={GROUND + 1.5} width={z.width + 20} height="14" rx="3" fill="#FFE08A" stroke={INK} strokeWidth="3" />
                      <text x={z.mid} y={GROUND + 42}>공공데이터 기록</text>
                      <text x={z.mid} y={GROUND + 64} fontWeight="400">AI 답변에는 없음</text>
                    </>
                  )}
                  {z.shown === 'mine' && (
                    <>
                      <rect x={z.from - 10} y={GROUND + 1.5} width={z.width + 20} height="14" rx="3" fill="#FFFFFF" stroke={INK} strokeWidth="3" />
                      <path d={Array.from({ length: 10 }, (_, i) => `M${z.from + 10 + i * 20} ${GROUND + 2}V${GROUND + 15}`).join('')} stroke={INK} strokeWidth="2" />
                      <text x={z.mid} y={GROUND + 42}>내가 확인함</text>
                    </>
                  )}
                  {z.shown === 'unknown' && (
                    <>
                      <path d={`M${z.from + 2} ${GROUND + 1}H${right}`} stroke={INK} strokeWidth="3" strokeDasharray="9 9" />
                      <text x={z.mid} y={GROUND + 42} fontSize="18">모름</text>
                    </>
                  )}
                  {z.shown === 'blocked' && (
                    <>
                      <path d={`M${z.from} ${GROUND + 1}V${GROUND - STEP}H${right}V${GROUND + 1}Z`} />
                      <text x={z.mid} y={GROUND + 42} fontSize="18">막힘</text>
                    </>
                  )}
                </g>
              )
            })}
          </g>
        </svg>
        <svg className="wheel" width="168" height="142" viewBox={VIEW} aria-hidden="true" style={{ top: GROUND - 138, marginLeft: -84 }}>
          {vehicle(mode, { distance: x, transition: move, ghost: readingOnly })}
        </svg>
      </div>

      <div className="push">
        <button type="button" onClick={() => step(-1)} disabled={pos <= 0}>뒤로</button>
        {halted
          ? <button type="button" className="main" onClick={readOn}>{here < last ? '다음 구간 기록만 보기' : '정리해서 보기'}</button>
          : done
            ? <button type="button" className="main" onClick={restart}>처음부터 다시</button>
            : <button type="button" className="main" onClick={() => step(1)}>앞으로 밀기</button>}
      </div>

      {done && (
        <section className="card" aria-labelledby="card-title">
          <h2 id="card-title">외출 카드</h2>
          <p><strong>{title}</strong>, {MODE_WORD[mode]}</p>
          <p>{last === 4 ? '네' : '세'} 구간을 모두 봤습니다. 기록이 있어도 끝까지 갈 수 있다는 보장은 아니며, 구간 사이의 길은 이 자료에 없습니다.</p>
          <dl className="facts">
            {segments.map((s, i) => <div key={s.key}><dt>{s.label}</dt><dd><Mark status={shown[i]} /></dd></div>)}
            {FACILITIES[mode].map((f) => <div key={f.key}><dt>{f.label}</dt><dd className="state">{FACILITY_WORD[facilities[f.key].state]}</dd></div>)}
          </dl>
          <h3>전화로 물을 것</h3>
          <ul>{(toAsk.length ? toAsk : ['적힌 기록이 오늘도 그대로인가요? 공사 중이거나 닫힌 곳은 없나요?']).map((q) => <li key={q}>{q}</li>)}</ul>
          {call}
          <h3>막힌 기록이 없는 다른 추천지</h3>
          {others.length
            ? <ul className="rows">{others.slice(0, 3).map((o) => <li key={o.id}><a href={`/place/${o.id}?by=${mode}`}><span>{o.title}</span></a></li>)}</ul>
            : <p>저장된 자료에서 찾지 못했습니다.</p>}
          <p className="small">추천지는 <a href={genrank}>출처: GenRank.com</a>, 측정 주 {dateWords(week)}. 기록은 <a href={TOUR_SOURCE}>한국관광공사</a>. 방문 전 전화로 확인하세요.</p>
        </section>
      )}

      <div className="panel" aria-live="polite">
        {!stop && (
          <>
            <p>바퀴를 오른쪽으로 밀어 보세요. 버튼이나 화살표 키로도 움직입니다.</p>
            {road[0]
              ? <><p>길은 AI가 이곳을 두고 쓴 문장입니다. 답변이 말하지 않은 구간에서 끊깁니다.</p>{say(road[0])}</>
              : <p>AI 답변에는 이곳의 이름만 나오고 설명한 문장이 없어, 길에 놓을 글이 없습니다.</p>}
          </>
        )}
        {stop && (
          <>
            <h2>{stop.label} <Mark status={state} /></h2>
            <p>
              {halted && state === 'blocked' && '여기서 막혔습니다. '}
              {halted && state === 'unknown' && '여기서 멈췄습니다. 갈 수 있는지 알 수 없습니다. '}
              {stop.text ? `기록: ${stop.text}` : '적힌 내용이 없습니다.'}
            </p>
            {state === 'mine' && (
              <>
                <p>{dateWords(checked[stop.key]!)}에 내가 확인했다고 표시했습니다. 공공데이터 기록이 아니며 이 기기에만 저장됩니다.</p>
                <p><button type="button" onClick={() => confirm(stop.key, false)}>확인 표시 지우기</button></p>
              </>
            )}
            <p>이곳을 추천한 AI 답변 <strong>{answers}편</strong> 중 이 구간을 말한 답변 <strong>{stop.mentions}편</strong></p>
            {stop.quote && say(stop.quote)}
            <p className="small"><a href={genrank}>출처: GenRank.com</a>, 측정 주 {dateWords(week)}. 기록은 <a href={TOUR_SOURCE}>한국관광공사</a>. 방문 전 전화로 확인하세요.</p>
            {(state === 'blocked' || state === 'unknown') && !done && (
              <div className="ask">
                <h3>전화로 이렇게 물어보세요</h3>
                <p>{askSentence(stop.key, state, mode)}</p>
                {call}
                {state === 'unknown' && (
                  <p>갈 수 있다는 답을 들었다면 끊긴 길을 이을 수 있습니다. <button type="button" onClick={() => confirm(stop.key, true)}>내가 확인함으로 잇기</button></p>
                )}
                <p><a href="#others">막힌 기록이 없는 다른 추천지 보기</a></p>
              </div>
            )}
            {readingOnly && <p>앞에서 막혔거나 모르는 구간이 있어, 지금은 기록만 보고 있습니다.</p>}
          </>
        )}
      </div>

      <ModePicker mode={mode} onChange={pick} />
      <p className="small">
        구간 기록은 대부분 휠체어를 기준으로 적혀 있습니다.{' '}
        {note ? `${MODE_WORD[mode]} 대여 기록: ${note}` : `${MODE_WORD[mode]} 대여에 관한 기록은 없습니다.`}
      </p>
    </section>
  )
}
