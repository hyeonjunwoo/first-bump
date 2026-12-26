import type { Metadata } from 'next'
import { ExploreList } from '@/components/ExploreList'
import { byNamed, facts } from '@/lib/data'
import { NAME } from '@/lib/text'

const title = '혹시 놀러 갈 곳을 찾고 있나요?'
const description = `최근 ${facts.weeks.length}주 AI 답변에 나온 여행지 ${byNamed().length}곳을 답변 수, 막힘과 모름 기록과 함께 봅니다.`
export const metadata: Metadata = {
  title, description, alternates: { canonical: '/explore' },
  openGraph: { title, description, url: '/explore', siteName: NAME, locale: 'ko_KR', type: 'website' },
}

export default function ExplorePage() {
  return (
    <>
      <h1>{title}</h1>
      <ExploreList list={byNamed()} />
    </>
  )
}
