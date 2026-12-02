import { useCallback, useEffect, useState } from 'react'
import { getApiHealth, type ApiHealth } from '../api'

export type ApiHealthState = 'loading' | 'ready' | 'error'

type HealthResult = { attempt: number; state: ApiHealthState; health: ApiHealth | null }

export type ApiHealthStatus = {
  state: ApiHealthState
  health: ApiHealth | null
  retry: () => void
}

/** Single local health request per attempt, shared by every indicator on the overview. */
export function useApiHealthStatus(): ApiHealthStatus {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<HealthResult>({ attempt: 0, state: 'loading', health: null })

  useEffect(() => {
    let active = true
    getApiHealth()
      .then((health) => {
        if (active) setResult({ attempt, state: 'ready', health })
      })
      .catch(() => {
        if (active) setResult({ attempt, state: 'error', health: null })
      })
    return () => { active = false }
  }, [attempt])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  const current: HealthResult = result.attempt === attempt
    ? result
    : { attempt, state: 'loading', health: null }

  return { state: current.state, health: current.health, retry }
}
