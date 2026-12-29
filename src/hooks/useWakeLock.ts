import { useEffect } from 'react'

/** Asks the device to keep the screen on while the page is open. Not every browser can. */
export function useWakeLock() {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    let closed = false
    // The browser drops the lock whenever the page is hidden, so it is asked for again.
    const request = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock.request('screen').then(
        (next) => {
          if (closed) void next.release()
          else lock = next
        },
        () => {},
      )
    }
    request()
    document.addEventListener('visibilitychange', request)
    return () => {
      closed = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [])
}
