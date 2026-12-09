'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  listGoogleConversionsAction,
  type ListGoogleConversionsResult,
} from '@/app/actions/google-conversions-actions'

export type GoogleConversionsState = { status: 'loading' } | ListGoogleConversionsResult

/**
 * Loads a Google account's conversion actions through the server action.
 * `accountId` null (account not created yet) never fetches. `retry` re-runs
 * the request; a stale answer from an earlier run is dropped.
 */
export function useGoogleConversions(accountId: string | null) {
  const [state, setState] = useState<GoogleConversionsState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!accountId) return
    let cancelled = false
    listGoogleConversionsAction(accountId)
      .then((res) => {
        if (!cancelled) setState(res)
      })
      .catch(() => {
        if (!cancelled) {
          setState({ ok: false, code: 'network', message: 'No se pudo conectar con el servidor. Probá de nuevo.' })
        }
      })
    return () => {
      cancelled = true
    }
  }, [accountId, attempt])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  return { state, retry }
}
