'use client'

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <>
      <h1>화면을 불러오지 못했습니다</h1>
      <p>잠시 뒤 다시 눌러 주세요. 급하다면 여행지에 바로 전화해 확인하세요.</p>
      <p><button type="button" className="button" onClick={reset}>다시 불러오기</button></p>
    </>
  )
}
