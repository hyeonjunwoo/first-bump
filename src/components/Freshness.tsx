'use client'
import { useEffect, useState } from 'react'
import { dateWords } from '@/lib/text'

type State = 'checking' | 'slow' | 'current' | 'newer' | 'error'

export function Freshness({ week }: { week: string }) {
  const [state, setState] = useState<State>('checking')
  const [latest, setLatest] = useState('')
  useEffect(() => {
    const stop = new AbortController()
    const slow = setTimeout(() => setState((s) => (s === 'checking' ? 'slow' : s)), 3000)
    fetch('/api/status', { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: { state: State; latest?: string }) => { setLatest(j.latest ?? ''); setState(j.state) })
      .catch(() => { if (!stop.signal.aborted) setState('error') })
      .finally(() => clearTimeout(slow))
    return () => { stop.abort(); clearTimeout(slow) }
  }, [])
  const saved = `${dateWords(week)} 주에 저장한 자료`
  return (
    <p role="status" className="small">
      {state === 'checking' && '새로 측정한 주가 있는지 확인하고 있습니다.'}
      {state === 'slow' && `GenRank.com의 응답이 늦어지고 있습니다. 지금 보이는 것은 ${saved}입니다.`}
      {state === 'current' && `${saved}이며, 더 새로운 측정은 없습니다.`}
      {state === 'newer' && `${dateWords(latest)} 주가 새로 측정되었습니다. 지금 보이는 것은 ${saved}입니다.`}
      {state === 'error' && `GenRank.com에 새 측정이 있는지 확인하지 못했습니다. 지금 보이는 것은 ${saved}입니다.`}
    </p>
  )
}
