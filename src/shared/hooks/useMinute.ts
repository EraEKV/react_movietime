import { useSyncExternalStore } from 'react'

const MINUTE = 60_000

function everyMinute(onChange: () => void) {
  const timer = setInterval(onChange, 10_000)
  return () => clearInterval(timer)
}

/** The current time in ms, rounded down to the minute: for "until 22:19". */
export const useMinute = (): number =>
  useSyncExternalStore(everyMinute, () => Math.floor(Date.now() / MINUTE) * MINUTE)
