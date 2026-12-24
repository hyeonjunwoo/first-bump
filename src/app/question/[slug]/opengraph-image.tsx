import { getQuestion } from '@/lib/data'
import { shareImage } from '@/lib/share-image'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = 'AI에게 물은 질문'

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const q = getQuestion((await params).slug)
  if (!q) return new Response('Not found', { status: 404 })
  return shareImage(q.text, `AI 답변에 나온 곳 중 무장애 기록이 있는 ${q.places.length}곳`)
}
