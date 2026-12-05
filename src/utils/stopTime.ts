// "Where I stopped" in a movie: typed as h:mm (or plain minutes), stored as whole minutes.

/** Longest film time accepted, in minutes (also the Firestore rules limit). */
export const STOP_TIME_MAX = 1000

/** "1:23" → 83, "45" → 45, "1:23:40" → 83 (seconds dropped). Null when it isn't a time. */
export function parseStopTime(input: string): number | null {
  const text = input.trim()
  const match = /^(\d{1,4})(?::(\d{1,2}))?(?::(\d{1,2}))?$/.exec(text)
  if (!match) return null
  const [, first, second, third] = match
  if ((second && Number(second) > 59) || (third && Number(third) > 59)) return null
  const minutes = second === undefined ? Number(first) : Number(first) * 60 + Number(second)
  return minutes > 0 && minutes <= STOP_TIME_MAX ? minutes : null
}

/** 83 → "1:23", 45 → "0:45": the way video players show time. */
export function formatStopTime(minutes: number): string {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}
