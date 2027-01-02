import { useEffect, useEffectEvent, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'

/** Router state of a link that means "watch", not "read about it". */
export const WATCH_NOW = { watch: true }

const asksToWatch = (state: unknown) =>
  typeof state === 'object' && state !== null && 'watch' in state && state.watch === true

/**
 * Presses "Watch" once when the page was opened by such a link. The wish is then taken out of
 * the history, so that Back and a reload show the page and don't start the player again.
 */
export function useWatchOnArrival(ready: boolean, watch: () => Promise<void>) {
  const location = useLocation()
  const navigate = useNavigate()
  const wanted = ready && asksToWatch(location.state)
  const done = useRef(false)
  const start = useEffectEvent(() => {
    void navigate({ search: location.search, hash: location.hash }, { replace: true, state: null })
    void watch()
  })
  useEffect(() => {
    if (!wanted) done.current = false
    if (!wanted || done.current) return
    done.current = true
    start()
  }, [wanted])
}
