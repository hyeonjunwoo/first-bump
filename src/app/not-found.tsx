import Link from 'next/link'

export default function NotFound() {
  return (
    <>
      <h1>저장된 자료에 없는 곳입니다</h1>
      <p>주소가 바뀌었거나, 최신 측정 주의 답변에 나오지 않은 곳입니다. 갈 수 없는 곳이라는 뜻은 아닙니다.</p>
      <p><Link className="button" href="/">여행지 고르기</Link></p>
    </>
  )
}
