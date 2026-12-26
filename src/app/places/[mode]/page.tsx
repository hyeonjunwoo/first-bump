import type { Metadata } from 'next'
import Link from 'next/link'
import { Chooser } from '@/components/Chooser'
import { Sources } from '@/components/Sources'
import { VehicleIcon } from '@/components/Vehicle'
import { places, tallyWords } from '@/lib/data'
import { MODE_WORD, NAME } from '@/lib/text'
import type { Mode } from '@/lib/types'

export const dynamicParams = false
export const generateStaticParams = () => (['stroller', 'wheelchair'] satisfies Mode[]).map((mode) => ({ mode }))
type Props = { params: Promise<{ mode: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const mode = (await params).mode as Mode
  const title = `${MODE_WORD[mode]}로 어디에 가나요?`
  const description = `AI가 추천한 여행지 ${places.length}곳 중 갈 곳을 골라, ${MODE_WORD[mode]}로 나서기 전에 주차장부터 화장실까지 기록을 확인합니다.`
  const url = `/places/${mode}`
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, siteName: NAME, locale: 'ko_KR', type: 'website' } }
}

export default async function PlacesPage({ params }: Props) {
  const mode = (await params).mode as Mode
  const rows = places.map((p) => ({ id: p.id, title: p.title, sido: p.sido, words: tallyWords(p) }))
  return (
    <>
      <p className="chosen"><VehicleIcon mode={mode} /><Link href="/">유아차, 휠체어 다시 고르기</Link></p>
      <h1>{MODE_WORD[mode]}로 어디에 가나요?</h1>
      <Chooser rows={rows} mode={mode} />
      <Sources href="https://www.genrank.com/ko-kr" />
    </>
  )
}
