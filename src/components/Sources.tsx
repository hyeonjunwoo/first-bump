import { tourCheckedAt, week } from '@/lib/data'
import { TOUR_SOURCE, dateWords } from '@/lib/text'
import { Freshness } from './Freshness'

// `ranked`: the page already says, next to its list, that the order is not a ranking.
export function Sources({ href, ranked = false }: { href: string; ranked?: boolean }) {
  return (
    <section className="sources" aria-labelledby="sources">
      <h2 id="sources">자료</h2>
      <p>AI 답변: <a href={href}>출처: GenRank.com</a>, 측정 주 {dateWords(week)}</p>
      <p>무장애 정보: <a href={TOUR_SOURCE}>출처: 한국관광공사 무장애 여행 정보</a>, {dateWords(tourCheckedAt)} 확인. <strong>방문 전 전화로 확인하세요.</strong></p>
      {!ranked && <p>답변에 나왔다는 것은 AI가 그 이름을 말했다는 뜻이며, 인기나 품질의 순위가 아닙니다.</p>}
      <Freshness week={week} />
    </section>
  )
}
