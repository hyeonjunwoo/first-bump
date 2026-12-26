import { shareImage } from '@/lib/share-image'
import { TAGLINE } from '@/lib/text'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = 'AI가 추천한 그곳, 바퀴로 끝까지 갈 수 있을까요?'

export default function Image() {
  return shareImage(alt, TAGLINE)
}
