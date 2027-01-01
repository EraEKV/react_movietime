import { useEffect, useState } from 'react'

/**
 * The pause in typing that starts a search. Long enough for slow typing on a phone: a search is
 * several requests. Enter doesn't wait for it.
 */
export const SEARCH_PAUSE_MS = 700

/** Returns `value` once it has stopped changing for `delay` ms. */
export function useDebouncedValue<T>(value: T, delay = SEARCH_PAUSE_MS): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timerId = setTimeout(() => setDebounced(value), delay)
    // A new value before the delay ends cancels the pending update.
    return () => clearTimeout(timerId)
  }, [value, delay])

  return debounced
}
