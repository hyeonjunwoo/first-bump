import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Mark } from '@/components/Mark'
import { Sources } from '@/components/Sources'
import { WheelRoad } from '@/components/WheelRoad'
import { alternatives, getPlace, getQuestion, places, stopsOf, tally, week } from '@/lib/data'
import { FACILITIES, FACILITY_WORD, STATUS_WORD, TOUR_SOURCE, dateWords, genrankPlace, genrankQuestion, modelName } from '@/lib/text'

export const dynamicParams = false
export const generateStaticParams = () => places.map((p) => ({ id: p.id }))
type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getPlace((await params).id)
  if (!p) return {}
  const words = stopsOf(p).map((s) => `${s.label} ${STATUS_WORD[p.segments[s.key].status]}`).join(', ')
  const title = `${p.title}, 바퀴로 갈 수 있을까요?`
  const description = `${words}. 유아차나 휠체어로 나서기 전에 확인하세요. 한국관광공사 무장애 여행 정보 기준입니다.`
  const url = `/place/${p.id}`
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, siteName: '첫 턱', locale: 'ko_KR', type: 'website' } }
}

export default async function PlacePage({ params }: Props) {
  const p = getPlace((await params).id)
  if (!p) notFound()
  const others = alternatives(p)
  const genrank = genrankPlace(p.genrankSlug)
  return (
    <>
      <h1>{p.title}</h1>
      <p className="lead">{p.address}</p>
      <WheelRoad
        id={p.id}
        title={p.title}
        road={p.road}
        others={others.map((o) => ({ id: o.id, title: o.title }))}
        facilities={p.facilities}
        segments={stopsOf(p).map((s) => ({ ...s, ...p.segments[s.key] }))}
        answers={p.answers}
        phone={p.phone}
        week={week}
        genrank={genrank}
        strollerNote={p.stroller}
        wheelchairNote={p.wheelchair}
      />

      <section id="others" aria-labelledby="others-title">
        <h2 id="others-title">막힌 기록이 없는 다른 추천지</h2>
        {others.length ? (
          <>
            <p>같은 질문의 AI 답변에 나온 곳입니다. 모름이 있는 구간은 갈 수 있다는 뜻이 아니니 전화로 확인하세요.</p>
            <ul className="rows">
              {others.map((o) => {
                const c = tally(o)
                return (
                  <li key={o.id}>
                    <Link href={`/place/${o.id}`}><span>{o.title}</span><span className="small">{o.sido}, 기록 {c.ok}{c.unknown ? `, 모름 ${c.unknown}` : ''}</span></Link>
                  </li>
                )
              })}
            </ul>
          </>
        ) : (
          <p>저장된 자료에서 조건에 맞는 곳을 찾지 못했습니다. <Link href="/">다른 여행지 고르기</Link></p>
        )}
      </section>

      <section aria-labelledby="records">
        <h2 id="records">구간별 기록</h2>
        <dl className="records">
          {stopsOf(p).map((s) => {
            const g = p.segments[s.key]
            return (
              <div key={s.key}>
                <dt>{s.label} <Mark status={g.status} /></dt>
                <dd>
                  <p>{g.text || '적힌 내용이 없습니다. 시설이 없는 것인지, 조사하지 않은 것인지 알 수 없습니다.'}</p>
                  <p>이곳을 추천한 AI 답변 {p.answers}편 중 이 구간을 말한 답변 {g.mentions}편</p>
                  {g.quote && <blockquote>{g.quote.text}<footer>{modelName(g.quote.model)}의 답변. <a href={genrankQuestion(g.quote.question)}>출처: GenRank.com</a>, 측정 주 {dateWords(week)}</footer></blockquote>}
                </dd>
              </div>
            )
          })}
          {FACILITIES.stroller.map((f) => {
            const g = p.facilities[f.key]
            return (
              <div key={f.key}>
                <dt>{f.label} <span className="state">{FACILITY_WORD[g.state]}</span></dt>
                <dd><p>{g.text || '적힌 내용이 없습니다. 시설이 없다는 뜻은 아니니 전화로 물어보세요.'}</p></dd>
              </div>
            )
          })}
        </dl>
        {p.segments.elevator.status === 'unknown' && (
          <p>{p.segments.elevator.text ? `엘리베이터 칸에는 이렇게 적혀 있습니다: ${p.segments.elevator.text}` : '엘리베이터에 관한 기록은 없습니다.'}</p>
        )}
        <p className="small">
          기록은 <a href={TOUR_SOURCE}>출처: 한국관광공사</a>, 답변 수는 <a href={genrank}>출처: GenRank.com</a>, 측정 주 {dateWords(week)}. 방문 전 전화로 확인하세요.
        </p>
      </section>

      {p.road.length > 0 && (
        <section aria-labelledby="words">
          <h2 id="words">길이 된 AI 문장</h2>
          <p>답변에서 그대로 옮긴 짧은 발췌입니다. 사실인지 확인한 내용은 아닙니다.</p>
          {p.road.map((r) => (
            <blockquote key={r.text}>{r.text}<footer>{modelName(r.model)}의 답변. <a href={genrankQuestion(r.question)}>출처: GenRank.com</a>, 측정 주 {dateWords(week)}</footer></blockquote>
          ))}
        </section>
      )}

      <section aria-labelledby="asked">
        <h2 id="asked">이곳이 답변에 나온 질문</h2>
        <ul className="rows">
          {p.questions.map((slug) => {
            const q = getQuestion(slug)
            return q && <li key={slug}><Link prefetch={false} href={`/question/${slug}`}><span>{q.text}</span></Link></li>
          })}
        </ul>
      </section>
      <Sources href={genrank} />
    </>
  )
}
