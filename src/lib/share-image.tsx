import 'server-only'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ImageResponse } from 'next/og'
import { VIEW, vehicle } from '@/components/Vehicle'
import { NAME } from './text'
import type { Status } from './types'

const size = { width: 1200, height: 630 }
const font = (n: string) => readFile(path.join(process.cwd(), 'assets', n))
const INK = '#3D3420'

export async function shareImage(title: string, note: string, road: { label: string; status: Status; word: string }[] = []) {
  const [regular, bold] = await Promise.all([font('Pretendard-Regular.otf'), font('Pretendard-Bold.otf')])
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#FFFFFF', color: INK, fontFamily: 'Pretendard' }}>
        <div style={{ display: 'flex', flexDirection: 'column', padding: '64px 72px 0' }}>
          <div style={{ fontSize: 34, fontWeight: 700 }}>{NAME}</div>
          <div style={{ fontSize: title.length > 24 ? 58 : 72, fontWeight: 700, lineHeight: 1.25, marginTop: 28, wordBreak: 'keep-all' }}>{title}</div>
          <div style={{ fontSize: 32, marginTop: 20, wordBreak: 'keep-all' }}>{note}</div>
        </div>
        <div style={{ display: 'flex', background: '#FFF6D6', height: 190, padding: '0 72px', alignItems: 'center' }}>
          {(road.length ? (['wheelchair'] as const) : (['stroller', 'wheelchair'] as const)).map((m) => (
            <svg key={m} width="154" height="130" viewBox={VIEW} style={{ marginRight: road.length ? 0 : 36 }}>{vehicle(m)}</svg>
          ))}
          {road.map((r) => (
            <div key={r.label} style={{ display: 'flex', flexDirection: 'column', marginLeft: road.length > 4 ? 26 : 38, fontSize: 30 }}>
              <div>{r.label}</div>
              <div style={{ display: 'flex', width: road.length > 4 ? 144 : 170, height: 18, marginTop: 12, marginBottom: 10, ...(r.status === 'blocked' ? { background: INK } : { borderBottom: `5px ${r.status === 'unknown' ? 'dashed' : 'solid'} ${INK}` }) }} />
              <div style={{ fontWeight: 700 }}>{r.word}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: 'Pretendard', data: regular, weight: 400 }, { name: 'Pretendard', data: bold, weight: 700 }] },
  )
}
