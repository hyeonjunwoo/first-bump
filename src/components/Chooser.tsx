'use client'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import type { Mode } from '@/lib/types'
import { MODE_WORD } from '@/lib/text'
import { VehicleIcon } from './Vehicle'

type Row = { id: string; title: string; sido: string; ok: number; blocked: number; unknown: number }

const counts = (r: Row) =>
  [`기록 ${r.ok}`, r.blocked ? `막힘 ${r.blocked}` : '', r.unknown ? `모름 ${r.unknown}` : ''].filter(Boolean).join(', ')

export function ModePicker({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  return (
    <fieldset className="modes">
      <legend>무엇을 밀고 가나요?</legend>
      {(['stroller', 'wheelchair'] as const).map((m) => (
        <label key={m}>
          <input type="radio" name="mode" checked={mode === m} onChange={() => onChange(m)} />
          <span><VehicleIcon mode={m} />{MODE_WORD[m]}</span>
        </label>
      ))}
    </fieldset>
  )
}

export function Chooser({ rows }: { rows: Row[] }) {
  const [mode, setMode] = useState<Mode>('stroller')
  const [word, setWord] = useState('')
  useEffect(() => { if (sessionStorage.getItem('mode') === 'wheelchair') setMode('wheelchair') }, [])
  const pick = (m: Mode) => { setMode(m); sessionStorage.setItem('mode', m) }
  const groups = useMemo(() => {
    const g = new Map<string, Row[]>()
    for (const r of rows) g.set(r.sido, [...(g.get(r.sido) ?? []), r])
    return [...g].sort((a, b) => a[0].localeCompare(b[0], 'ko'))
  }, [rows])
  const key = word.replace(/\s/g, '').toLowerCase()
  const found = key ? rows.filter((r) => (r.title + ' ' + r.sido).replace(/\s/g, '').toLowerCase().includes(key)) : []
  const list = (items: Row[]) => (
    <ul className="rows">
      {items.map((r) => (
        <li key={r.id}>
          <Link prefetch={false} href={`/place/${r.id}?by=${mode}`}><span>{r.title}</span><span className="small">{counts(r)}</span></Link>
        </li>
      ))}
    </ul>
  )
  return (
    <section aria-labelledby="choose">
      <ModePicker mode={mode} onChange={pick} />
      <h2 id="choose">어디로 가나요?</h2>
      <label className="search">
        <span>여행지나 지역 이름</span>
        <input type="search" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" enterKeyHint="search" />
      </label>
      <p role="status" className="small">
        {!key && `최신 측정 주의 답변에 나왔고, 네 구간 중 세 곳 이상 기록이 있는 ${rows.length}곳입니다. 가나다순입니다.`}
        {key && found.length > 0 && `${found.length}곳을 찾았습니다.`}
        {key && found.length === 0 && `저장된 자료에 '${word.trim()}'에 맞는 곳이 없습니다. 갈 수 없는 곳이라는 뜻은 아닙니다. 다른 이름이나 지역으로 찾아보세요.`}
      </p>
      {key
        ? list(found)
        : groups.map(([sido, items]) => (
            <details key={sido}>
              <summary>{sido} <span className="small">{items.length}곳</span></summary>
              {list(items)}
            </details>
          ))}
    </section>
  )
}
