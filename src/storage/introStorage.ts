/**
 * Whether this browser has seen what Movietime is: `new` until the introduction is watched,
 * skipped or not needed (somebody has signed in), then `seen`. Kept on the device, because a
 * visitor without an account has nowhere else to keep it.
 */
const KEY = 'movietime.intro.v1'
/** What only an earlier visit leaves behind. */
const TRACES = ['movietime.home.v1', 'movietime.library.v1', 'movietime.preferences.v1']

const read = (): string | null => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    // Storage is blocked: nothing could be remembered, so the introduction would come every time.
    return 'seen'
  }
}

function write(value: 'new' | 'seen') {
  try {
    localStorage.setItem(KEY, value)
  } catch {
    // See above.
  }
}

/**
 * Called once as the app starts, before anything else is saved: whoever has been here before
 * this page existed knows Movietime already.
 */
export function prepareIntro(): void {
  if (read() !== null) return
  write(TRACES.some((key) => localStorage.getItem(key) !== null) ? 'seen' : 'new')
}

export const isIntroDue = (): boolean => read() === 'new'
export const markIntroSeen = (): void => write('seen')
