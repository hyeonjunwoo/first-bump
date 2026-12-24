import { NextResponse } from 'next/server'
import { week } from '@/lib/data'

// Asks GenRank at most once a day whether a newer week has been measured. The key stays on the server.
export const dynamic = 'force-dynamic'
let failedUntil = 0

type Run = { scope: string; status: string; questions_total: number; week_start: string }

export async function GET() {
  const fail = () => NextResponse.json({ state: 'error', week }, { headers: { 'Cache-Control': 'no-store' } })
  const key = process.env.GENRANK_API_KEY
  if (!key || Date.now() < failedUntil) return fail()
  try {
    const res = await fetch('https://www.genrank.com/api/v2/runs?language=ko&weeks=4', {
      headers: { Authorization: `Bearer ${key}` },
      cache: 'force-cache',
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) throw new Error(String(res.status))
    const { runs } = (await res.json()) as { runs: Run[] }
    const latest = runs
      .filter((r) => r.scope === 'national' && r.status === 'completed' && r.questions_total > 1000)
      .map((r) => r.week_start)
      .sort()
      .at(-1)
    if (!latest) throw new Error('no completed run')
    return NextResponse.json(
      { state: latest > week ? 'newer' : 'current', week, latest },
      { headers: { 'Cache-Control': 'public, s-maxage=3600' } },
    )
  } catch {
    failedUntil = Date.now() + 10 * 60 * 1000
    return fail()
  }
}
