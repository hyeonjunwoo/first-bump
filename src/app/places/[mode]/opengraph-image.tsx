import { shareImage } from '@/lib/share-image'
import { MODE_WORD } from '@/lib/text'
import type { Mode } from '@/lib/types'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = '여행지 고르기'

export default async function Image({ params }: { params: Promise<{ mode: string }> }) {
  const word = MODE_WORD[(await params).mode as Mode]
  if (!word) return new Response('Not found', { status: 404 })
  return shareImage(`${word}로 어디에 가나요?`, 'AI가 추천한 여행지의 기록을 나서기 전에 확인하세요.')
}
