import { shareImage } from '@/lib/share-image'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = '혹시 놀러 갈 곳을 찾고 있나요?'

export default function Image() {
  return shareImage(alt, 'AI 답변에 나온 여행지를 막힘, 모름 기록과 함께 봅니다.')
}
