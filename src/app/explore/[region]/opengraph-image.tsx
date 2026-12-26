import { getRegion } from '@/lib/data'
import { shareImage } from '@/lib/share-image'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = '지역별 여행지'

export default async function Image({ params }: { params: Promise<{ region: string }> }) {
  const r = getRegion((await params).region)
  if (!r) return new Response('Not found', { status: 404 })
  return shareImage(`${r.name}에서 놀러 갈 곳을 찾고 있나요?`, 'AI 답변에 나온 여행지를 막힘, 모름 기록과 함께 봅니다.')
}
