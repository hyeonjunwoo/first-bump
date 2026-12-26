import type { Shown } from '@/lib/types'
import { SHOWN_WORD } from '@/lib/text'

// Each status has its own word and its own shape: a filled step, a dashed broken road, a plain road,
// and a yellow bridge for what the user confirmed.
export function Mark({ status, word = SHOWN_WORD[status] }: { status: Shown; word?: string }) {
  return (
    <span className="mark">
      <svg width="34" height="20" viewBox="0 0 34 20" aria-hidden="true" fill="none" stroke="#3D3420" strokeWidth="2.5">
        {status === 'blocked' && <path d="M1 18H12V5H33V18Z" fill="#3D3420" />}
        {status === 'unknown' && <path d="M1 13H33" strokeDasharray="4 5" />}
        {status === 'ok' && <path d="M1 13H33" />}
        {status === 'mine' && <path d="M2 9H32V16H2Z" fill="#FFE08A" />}
      </svg>
      {word}
    </span>
  )
}
