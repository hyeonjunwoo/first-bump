import Link from 'next/link'
import { entranceOnly, facts, namedIn, regions, stopsOf, week } from '@/lib/data'
import { ENTRANCE_ONLY, dateWords, genrankPlace, regionPath, shortRange } from '@/lib/text'
import type { Place, Status } from '@/lib/types'
import { Mark } from './Mark'
import { Sources } from './Sources'

const FIRST = 10

function Row({ p }: { p: Place }) {
  const stops = stopsOf(p)
  const where = (status: Status) => stops.filter((s) => s.status === status).map((s) => s.label).join(', ')
  const blocked = where('blocked')
  const only = entranceOnly(p)
  const unknown = where('unknown')
  return (
    <li>
      <p className="named"><Link prefetch={false} href={`/place/${p.id}`}>{p.title}</Link><span>AI 답변 <strong>{namedIn(p.id)}편</strong></span></p>
      <p className="marks">
        {blocked && <Mark status="blocked" word={`막힘: ${blocked}`} />}
        {only && <Mark status="unknown" word={ENTRANCE_ONLY} />}
        {unknown && !only && <Mark status="unknown" word={`모름: ${unknown}`} />}
        {!blocked && !unknown && <Mark status="ok" word="막힌 기록 없음" />}
      </p>
      <p className="small"><a href={genrankPlace(p.genrankSlug)}>출처: GenRank.com</a>, 측정 주 {shortRange(facts.weeks)}</p>
    </li>
  )
}

// `region` is the short name used in the address; without it, every region.
export function ExploreList({ list, region }: { list: Place[]; region?: string }) {
  const rest = list.slice(FIRST)
  return (
    <>
      <nav className="regions" aria-label="지역">
        <Link href="/explore" aria-current={region ? undefined : 'page'}>전체</Link>
        {regions.map((r) => <Link key={r.name} prefetch={false} href={regionPath(r.name)} aria-current={r.name === region ? 'page' : undefined}>{r.name}</Link>)}
      </nav>
      <p>네 구간 중 세 곳 이상 무장애 기록이 있는 {list.length}곳을, 최근 {facts.weeks.length}주 AI 답변에 많이 나온 순서로 보여줍니다. 수가 같으면 가나다순입니다.</p>
      <ul className="explore">{list.slice(0, FIRST).map((p) => <Row key={p.id} p={p} />)}</ul>
      {rest.length > 0 && (
        <details>
          <summary>전체 보기 <span className="small">나머지 {rest.length}곳</span></summary>
          <ul className="explore">{rest.map((p) => <Row key={p.id} p={p} />)}</ul>
        </details>
      )}
      <p className="small below">
        AI 답변에 나온 횟수이며 인기나 품질 순위가 아닙니다. 여행지 관련 질문 {facts.questions}개의 답변에서 세었고, 한 답변에 여러 번 나와도 한 편입니다.
        {' '}{dateWords(week)} 주의 답변에 나오지 않은 곳과 기록이 모자란 곳은 빠져 있습니다. "{ENTRANCE_ONLY}"은 산, 해변, 섬처럼 입구를 지나서도 길이 긴데 그 길의 기록이 없다는 뜻입니다. 막힌 기록이 없어도 끝까지 갈 수 있다는 보장은 아닙니다.
      </p>
      <Sources href="https://www.genrank.com/ko-kr" ranked />
    </>
  )
}
