import type { Metadata } from 'next'
import Link from 'next/link'
import { Chooser } from '@/components/Chooser'
import { Sources } from '@/components/Sources'
import { places, questions, tally } from '@/lib/data'

export const metadata: Metadata = { alternates: { canonical: '/' } }

export default function Home() {
  const rows = places.map((p) => ({ id: p.id, title: p.title, sido: p.sido, ...tally(p) }))
  return (
    <>
      <h1>AI가 추천한 그곳, 바퀴로 끝까지 갈 수 있을까요?</h1>
      <p className="lead">나서기 전에 바퀴를 밀어 주차장부터 화장실까지, 남아 있는 기록과 비어 있는 기록을 확인하세요.</p>
      <Chooser rows={rows} />
      <section aria-labelledby="questions">
        <h2 id="questions">AI에게 이렇게 물었습니다</h2>
        <ul className="rows">
          {questions.map((q) => <li key={q.slug}><Link prefetch={false} href={`/question/${q.slug}`}><span>{q.text}</span></Link></li>)}
        </ul>
      </section>
      <Sources href="https://www.genrank.com/ko-kr" />
    </>
  )
}
