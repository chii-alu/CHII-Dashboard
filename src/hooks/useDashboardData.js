'use client'

// Load data in a component:
//   const { data, loading, error } = useDashboardData(() => getHeadlines('EXEC', 'At a Glance'), [])
// The component reloads by itself after each Excel sync (useRefreshTick).
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRefreshTick } from './useRefreshTick'

export function useDashboardData(fetcher, deps = []) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const latest = useRef(0)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(async () => {
    const call = ++latest.current
    setLoading(true)
    try {
      const result = await fetcher()
      if (call === latest.current) { setData(result); setError(null) }
    } catch (e) {
      if (call === latest.current) setError(e.message)
    } finally {
      if (call === latest.current) setLoading(false)
    }
  }, deps)

  // Reload after each Excel sync (see useRefreshTick). This used to keep a live Supabase Realtime
  // subscription per hook, which cost a lot of database disk IO.
  const tick = useRefreshTick()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load, tick])

  return { data, loading, error, refresh: load }
}
