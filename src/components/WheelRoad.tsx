'use client'
import { useEffect, useRef, useState } from 'react'
import type { Mode, Place, Segment, SegmentKey } from '@/lib/types'
import { FACILITIES, FACILITY_WORD, MODE_WORD, STATUS_WORD, TOUR_SOURCE, askSentence, dateWords } from '@/lib/text'
import { ModePicker } from './Chooser'
import { Mark } from './Mark'
import { FRONT, VIEW, vehicle } from './Vehicle'

type Stop = Segment & { key: SegmentKey; label: string }
type Props = {
  facilities: Place['facilities']; segments: Stop[]; answers: number; phone: string; week: string; genrank: string
  strollerNote: string; wheelchairNote: string
}

const GAP = 220 // px of road between two stops
const GROUND = 210
const STEP = 24 // drawn height of 막힘; a symbol, not a measured height
const INK = '#3D3420'

export function WheelRoad({ facilities, segments, answers, phone, week, genrank, strollerNote, wheelchairNote }: Props) {
  const last = segments.length
  const [mode, setMode] = useState<Mode>('stroller')
  const [pos, setPos] = useState(0) // 0 is the start, 1..last are the stops
  const [seen, setSeen] = useState(0) // stops up to here may be passed although blocked or unknown
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ x: number; y: number; pos: number } | null>(null)
  const scene = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const by = new URLSearchParams(window.location.search).get('by') ?? sessionStorage.getItem('mode')
    if (by === 'wheelchair' || by === 'stroller') setMode(by)
  }, [])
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
  const pick = (m: Mode) => { setMode(m); sessionStorage.setItem('mode', m) }

  // The wheel can never roll past the first blocked or unknown stop that has not been read.
  const wall = segments.findIndex((s, i) => s.status !== 'ok' && i + 1 > seen)
  const limit = wall === -1 ? last : wall + 1
  const clamp = (n: number) => Math.min(limit, Math.max(0, n))

  const here = Math.floor(pos + 0.05)
  const stop = here > 0 ? segments[here - 1] : null
  const atStop = stop !== null && Math.abs(pos - here) <= 0.05
  const halted = atStop && here > seen && stop.status !== 'ok'
  const readingOnly = segments.some((s, i) => s.status !== 'ok' && i + 1 < pos - 0.05)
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
    setPos((p) => (Math.abs(p - Math.round(p)) < 0.2 ? clamp(Math.round(p)) : p))
  }

  const front = FRONT[mode] // the step or the gap begins right at the front wheel
  const move = dragging ? 'none' : 'transform 0.45s ease-out'
  const valueText = !stop ? '출발 전' : `${stop.label}, ${STATUS_WORD[stop.status]}`
  const note = mode === 'stroller' ? strollerNote : wheelchairNote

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
        aria-valuemin={0} aria-valuemax={last} aria-valuenow={here} aria-valuetext={valueText}
        onKeyDown={onKey}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, pos }; setDragging(true) }}
        onPointerMove={(e) => { if (drag.current) setPos(clamp(drag.current.pos + (e.clientX - drag.current.x) / GAP)) }}
        onPointerUp={release} onPointerCancel={release}
      >
        <svg className="world" width={GAP * last + 1600} height="280" aria-hidden="true" style={{ transform: `translateX(${-pos * GAP - 800}px)`, transition: move }}>
          <g transform="translate(800 0)">
            <rect x={-800} y={GROUND} width={GAP * last + 1600} height="70" fill="#FFF6D6" />
            <path d={`M-800 ${GROUND}H${GAP * last + 800}`} stroke={INK} strokeWidth="3" />
            {segments.map((s, i) => {
              const x = (i + 1) * GAP
              // the name stands right above its own step or gap; the vehicle waits just before it
              const mid = s.status === 'ok' ? x : x + front + (s.status === 'blocked' ? 35 : 48)
              return (
                <g key={s.key}>
                  <text x={mid} y="36" textAnchor="middle" fontSize="18" fontWeight="700" fill={INK}>{s.label}</text>
                  <path d={`M${mid} 46V58`} stroke={INK} strokeWidth="2" />
                  {s.status === 'blocked' && <path d={`M${x + front} ${GROUND + 1}V${GROUND - STEP}H${x + front + 70}V${GROUND + 1}Z`} fill={INK} />}
                  {s.status === 'unknown' && (
                    <>
                      <rect x={x + front} y={GROUND - 3} width={96} height="74" fill="#FFFFFF" />
                      <path d={`M${x + front + 2} ${GROUND}H${x + front + 96}`} stroke={INK} strokeWidth="3" strokeDasharray="9 9" />
                    </>
                  )}
                  {s.status !== 'ok' && <text x={mid} y={GROUND + 42} textAnchor="middle" fontSize="18" fontWeight="700" fill={INK}>{STATUS_WORD[s.status]}</text>}
                </g>
              )
            })}
          </g>
        </svg>
        <svg className="wheel" width="168" height="142" viewBox={VIEW} aria-hidden="true" style={{ top: GROUND - 140, marginLeft: -84 }}>
          {vehicle(mode, { distance: pos * GAP, transition: move, ghost: readingOnly })}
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

      <div className="panel" aria-live="polite">
        {!stop && <p>바퀴를 오른쪽으로 밀어 보세요. 버튼이나 화살표 키로도 움직입니다.</p>}
        {stop && (
          <>
            <h2>{stop.label} <Mark status={stop.status} /></h2>
            <p>
              {halted && stop.status === 'blocked' && '여기서 막혔습니다. '}
              {halted && stop.status === 'unknown' && '여기서 멈췄습니다. 갈 수 있는지 알 수 없습니다. '}
              {stop.text ? `기록: ${stop.text}` : '적힌 내용이 없습니다.'}
            </p>
            <p>이곳을 추천한 AI 답변 <strong>{answers}편</strong> 중 이 구간을 말한 답변 <strong>{stop.mentions}편</strong></p>
            <p className="small"><a href={genrank}>출처: GenRank.com</a>, 측정 주 {dateWords(week)}. 기록은 <a href={TOUR_SOURCE}>한국관광공사</a>. 방문 전 전화로 확인하세요.</p>
            {stop.status !== 'ok' && (
              <div className="ask">
                <h3>전화로 이렇게 물어보세요</h3>
                <p>{askSentence(stop.key, stop.status, mode)}</p>
                {phone ? <a className="button" href={`tel:${phone.replace(/-/g, '')}`}>{phone} 전화 걸기</a> : <p>등록된 전화번호가 없습니다.</p>}
                <p><a href="#others">막힌 기록이 없는 다른 추천지 보기</a></p>
              </div>
            )}
            {readingOnly && <p>앞에서 막혔거나 모르는 구간이 있어, 지금은 기록만 보고 있습니다.</p>}
            {done && (
              <div className="ask">
                <h3>{last === 4 ? '네' : '세'} 구간을 모두 봤습니다</h3>
                <p>{(['ok', 'blocked', 'unknown'] as const).map((k) => `${STATUS_WORD[k]} ${segments.filter((s) => s.status === k).length}곳`).join(', ')}. 기록이 있어도 끝까지 갈 수 있다는 보장은 아니며, 구간 사이의 길은 이 자료에 없습니다.</p>
                {phone && stop.status === 'ok' && <a className="button" href={`tel:${phone.replace(/-/g, '')}`}>{phone} 전화 걸기</a>}
              </div>
            )}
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
