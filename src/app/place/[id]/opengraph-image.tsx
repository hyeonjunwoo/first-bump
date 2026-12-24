import { getPlace, stopsOf } from '@/lib/data'
import { shareImage } from '@/lib/share-image'
import { STATUS_WORD } from '@/lib/text'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = '여행지의 구간별 기록'

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const p = getPlace((await params).id)
  if (!p) return new Response('Not found', { status: 404 })
  return shareImage(p.title, '바퀴로 끝까지 갈 수 있을까요?', stopsOf(p).map((s) => {
    const status = p.segments[s.key].status
    return { label: s.label, status, word: STATUS_WORD[status] }
  }))
}
