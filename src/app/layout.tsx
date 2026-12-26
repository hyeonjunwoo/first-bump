import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './globals.css'
import { NAME, TAGLINE, siteUrl } from '@/lib/text'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${NAME}: ${TAGLINE}`, template: `%s | ${NAME}` },
  description: 'AI가 추천한 여행지의 주차장, 입구, 엘리베이터, 화장실 기록을 유아차나 휠체어로 나서기 전에 확인합니다.',
  openGraph: { siteName: NAME, locale: 'ko_KR', type: 'website' },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true },
}
export const viewport: Viewport = { themeColor: '#FFE08A', width: 'device-width', initialScale: 1 }

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <header className="top"><div><Link href="/">{NAME}</Link><p>{TAGLINE}</p></div></header>
        <main>{children}</main>
      </body>
    </html>
  )
}
