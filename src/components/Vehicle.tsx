import type { Mode } from '@/lib/types'

const INK = '#3D3420'
const YELLOW = '#FFE08A'

// Distance from the middle of the drawing to the front edge of its front wheel.
export const FRONT: Record<Mode, number> = { stroller: 58, wheelchair: 62 }

type Look = { distance?: number; transition?: string; ghost?: boolean; small?: boolean }

function wheel(x: number, r: number, spokes: number, look: Look, rim = false) {
  const { distance, transition, ghost, small } = look
  const tyre = small ? 9 : 8
  // plain functions and attributes, so the share image can draw the same picture
  const spin = distance === undefined ? {} : { style: { transform: `rotate(${(distance * 180) / (Math.PI * r)}deg)`, transition } }
  return (
    <g key={x} transform={`translate(${x} ${-r})`}>
      <g {...spin}>
        {Array.from({ length: spokes }, (_, i) => {
          const a = (i * 2 * Math.PI) / spokes
          return <path key={i} d={`M0 0L${(Math.sin(a) * (r - 5)).toFixed(2)} ${(-Math.cos(a) * (r - 5)).toFixed(2)}`} strokeWidth={small ? 3 : 2} />
        })}
        <circle cx="0" cy="0" r={r - tyre / 2} strokeWidth={tyre} strokeDasharray={ghost ? '6 6' : 'none'} stroke={ghost ? '#FFFFFF' : INK} />
        <circle cx="0" cy="0" r={r - tyre / 2} strokeWidth={ghost ? 3 : tyre - 5} stroke={ghost ? INK : YELLOW} strokeDasharray={ghost ? '6 6' : 'none'} />
        {rim && !small ? <circle cx="0" cy="0" r={r - 13} strokeWidth="2" /> : null}
        <circle cx="0" cy="0" r={Math.max(3, r / 7)} fill={INK} />
      </g>
    </g>
  )
}

// Both face right and stand on y = 0. The wheels turn; the rest stays level.
export function vehicle(mode: Mode, look: Look = {}) {
  const fill = look.ghost ? '#FFFFFF' : YELLOW
  const line = look.small ? 5 : 4
  const dash = look.ghost ? '6 6' : 'none'
  if (mode === 'wheelchair') {
    return (
      <g fill="none" stroke={INK} strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash}>
        <path d="M-32 -62L-40 -120H-58" />
        <path d="M-34 -72L-41 -118H-31L-25 -72Z" fill={fill} />
        <path d="M-30 -92H20Q26 -92 26 -86V-68" />
        <path d="M-32 -72H34Q38 -72 38 -67V-62H-32Z" fill={fill} />
        <path d="M34 -62L52 -33H69" />
        <path d="M30 -62V-40Q30 -32 38 -32H46V-14" />
        {wheel(-14, 42, 10, look, true)}
        {wheel(48, 12, 4, look)}
      </g>
    )
  }
  return (
    <g fill="none" stroke={INK} strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash}>
      <path d="M-16 -46L36 -20M18 -46L-34 -20" />
      <path d="M-44 -84L-64 -114H-78" />
      <path d="M0 -84V-132A48 48 0 0 1 48 -84Z" fill={fill} />
      <path d="M0 -84L25 -125M0 -84L42 -108" strokeWidth={look.small ? 4 : 3} />
      <path d="M-46 -84H48C48 -58 30 -46 8 -46H-8C-30 -46 -46 -60 -46 -84Z" fill={fill} />
      {wheel(-34, 20, 6, look)}
      {wheel(36, 20, 6, look)}
    </g>
  )
}

export const VIEW = '-84 -138 168 142'

export function VehicleIcon({ mode }: { mode: Mode }) {
  return <svg width="76" height="64" viewBox={VIEW} aria-hidden="true">{vehicle(mode, { small: true })}</svg>
}
