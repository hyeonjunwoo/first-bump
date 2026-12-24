import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './globals.css'
import { siteUrl } from '@/lib/text'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: '첫 턱: AI가 추천한 그곳, 바퀴로 끝까지 갈 수 있을까요?', template: '%s | 첫 턱' },
  description: 'AI가 추천한 여행지의 주차장, 입구, 엘리베이터, 화장실 기록을 유아차나 휠체어로 나서기 전에 확인합니다.',
  openGraph: { siteName: '첫 턱', locale: 'ko_KR', type: 'website' },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true },
}
export const viewport: Viewport = { themeColor: '#FFFFFF', width: 'device-width', initialScale: 1 }

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <header className="top"><Link href="/">첫 턱</Link></header>
        <main>{children}</main>
      </body>
    </html>
  )
}
