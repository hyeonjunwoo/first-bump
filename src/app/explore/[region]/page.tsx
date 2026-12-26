import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ExploreList } from '@/components/ExploreList'
import { byNamed, facts, getRegion, regions } from '@/lib/data'
import { NAME, regionPath } from '@/lib/text'

export const dynamicParams = false
export const generateStaticParams = () => regions.map((r) => ({ region: r.name }))
type Props = { params: Promise<{ region: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = getRegion((await params).region)
  if (!r) return {}
  const title = `${r.name}에서 놀러 갈 곳을 찾고 있나요?`
  const description = `최근 ${facts.weeks.length}주 AI 답변에 나온 ${r.name} 여행지 ${byNamed(r.sido).length}곳을 답변 수, 막힘과 모름 기록과 함께 봅니다.`
  const url = regionPath(r.name)
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, siteName: NAME, locale: 'ko_KR', type: 'website' } }
}

export default async function RegionPage({ params }: Props) {
  const r = getRegion((await params).region)
  if (!r) notFound()
  return (
    <>
      <h1>{r.name}에서 놀러 갈 곳을 찾고 있나요?</h1>
      <ExploreList list={byNamed(r.sido)} region={r.name} />
    </>
  )
}
