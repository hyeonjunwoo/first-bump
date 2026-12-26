import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Sources } from '@/components/Sources'
import { getPlace, getQuestion, questions, tally, week } from '@/lib/data'
import { NAME, dateWords, genrankQuestion } from '@/lib/text'

export const dynamicParams = false
export const generateStaticParams = () => questions.map((q) => ({ slug: q.slug }))
type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const q = getQuestion((await params).slug)
  if (!q) return {}
  const description = `이 질문의 AI 답변 ${q.answers}편에 나온 곳 중 무장애 기록이 있는 ${q.places.length}곳을 바퀴로 밀어 확인합니다.`
  const url = `/question/${q.slug}`
  return { title: q.text, description, alternates: { canonical: url }, openGraph: { title: q.text, description, url, siteName: NAME, locale: 'ko_KR', type: 'website' } }
}

export default async function QuestionPage({ params }: Props) {
  const q = getQuestion((await params).slug)
  if (!q) notFound()
  const list = q.places.map((id) => getPlace(id)!).sort((a, b) => a.title.localeCompare(b.title, 'ko'))
  return (
    <>
      <h1>{q.text}</h1>
      <p>이 질문에 AI가 답한 {q.answers}편에 나온 곳 중, 네 구간 가운데 세 곳 이상 무장애 기록이 있는 {list.length}곳입니다. 가나다순이며 순위가 아닙니다.</p>
      <p className="small"><a href={genrankQuestion(q.slug)}>출처: GenRank.com에서 답변 원문 보기</a>, 측정 주 {dateWords(week)}</p>
      <ul className="rows">
        {list.map((p) => {
          const c = tally(p)
          return (
            <li key={p.id}>
              <Link prefetch={false} href={`/place/${p.id}`}><span>{p.title}</span><span className="small">{p.sido}, 기록 {c.ok}{c.blocked ? `, 막힘 ${c.blocked}` : ''}{c.unknown ? `, 모름 ${c.unknown}` : ''}</span></Link>
            </li>
          )
        })}
      </ul>
      <Sources href={genrankQuestion(q.slug)} />
    </>
  )
}
