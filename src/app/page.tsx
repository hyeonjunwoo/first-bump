import type { Metadata } from 'next'
import Link from 'next/link'
import { Chooser } from '@/components/Chooser'
import { Sources } from '@/components/Sources'
import { dateWords } from '@/lib/text'
import { facts, places, questions, tally } from '@/lib/data'

export const metadata: Metadata = { alternates: { canonical: '/' } }

export default function Home() {
  const rows = places.map((p) => ({ id: p.id, title: p.title, sido: p.sido, ...tally(p) }))
  const total = facts.answers.toLocaleString('en-US')
  const restroom = facts.terms.find((t) => t.key === 'restroom')!
  const period = `측정 주 ${dateWords(facts.weeks[0])}부터 ${dateWords(facts.weeks.at(-1)!)}까지 ${facts.weeks.length}주`
  return (
    <>
      <h1>AI가 추천한 그곳, 바퀴로 끝까지 갈 수 있을까요?</h1>
      <p className="found"><strong>여행지를 추천한 AI 답변 {total}편 중 “장애인 화장실”을 말한 답변은 {restroom.answers}편이었습니다.</strong></p>
      <p className="small"><a href="https://www.genrank.com/ko-kr">출처: GenRank.com</a>, {period}. <a href="#said">어떻게 셌나요</a></p>
      <p className="lead">나서기 전에 바퀴를 밀어 주차장부터 화장실까지, 남아 있는 기록과 비어 있는 기록을 확인하세요.</p>
      <Chooser rows={rows} />
      <section aria-labelledby="said">
        <h2 id="said">AI 답변이 말한 것과 말하지 않은 것</h2>
        <p>여행지 관련 질문 {facts.questions}개에 AI가 장소를 하나 이상 추천한 답변 {total}편에서, 아래 낱말이 나온 답변을 셌습니다.</p>
        <dl className="facts">
          {facts.terms.map((t) => <div key={t.key}><dt>{t.label}</dt><dd className="state">{t.answers}편</dd></div>)}
        </dl>
        <p>한 답변에 여러 번 나와도 한 편입니다. “산 중턱”이나 “계단식 논”처럼 뜻이 다른 말은 뺐습니다. 계단과 경사는 등산로와 해변을 설명한 말이 대부분이며, 갈 수 있다는 뜻으로 센 것이 아닙니다. 질문이 이 시설들을 따로 묻지는 않았습니다.</p>
        <p className="small"><a href="https://www.genrank.com/ko-kr">출처: GenRank.com</a>, {period}</p>
      </section>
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
