// When is an episode or a film over? The players never say so. Player 3 reports the time, so
// its time is compared with the start of the credits; for the others only the time the video
// spent on the screen is known, which is enough to offer the next episode but not to mark one.

/** Without the credits' time: an exit after this share of the running time means "finished". */
const LEFT_SHARE = 0.85
/** Without leaving the player: this far in, it is over anyway. */
const QUIET_SHARE = 0.95
const QUIET_AFTER_CREDITS_S = 30
/** Credits before the middle are a mistake in the database. */
const EARLIEST_CREDITS_SHARE = 0.5
/** The time jumped back to the very beginning: the player went on to the next episode. */
const RESTART_S = 30

export interface WatchTarget {
  /** From this second on, leaving the player means "finished". */
  endsAt: number
  /** From this second on it is finished even if nobody leaves the player. */
  quietAt: number
}

/** Null when neither the credits nor the running time is known: then nothing is guessed. */
export function watchTarget(
  creditsAt: number | null,
  runtimeMinutes: number | null,
): WatchTarget | null {
  const length = runtimeMinutes ? runtimeMinutes * 60 : null
  if (creditsAt && (!length || creditsAt >= length * EARLIEST_CREDITS_SHARE)) {
    return { endsAt: creditsAt, quietAt: creditsAt + QUIET_AFTER_CREDITS_S }
  }
  return length ? { endsAt: length * LEFT_SHARE, quietAt: length * QUIET_SHARE } : null
}

/**
 * - `watched`: over, and the person is still in the player. Mark it, show nothing.
 * - `finished`: over, and the person left the player. Mark it and offer what comes next.
 * - `maybe`: probably over, but this player doesn't tell the time. Only offer the next one.
 * - `next`: the player went on to the next episode by itself.
 */
export type WatchSignal = 'watched' | 'finished' | 'maybe' | 'next'

export interface WatchTracker {
  /** The credits' time arrives later than the video starts. */
  setTarget: (target: WatchTarget | null) => void
  /** Seconds into the video, or seconds on the screen when the player doesn't tell. */
  time: (seconds: number) => WatchSignal[]
  /** Left fullscreen, or went back from the player on the TV. */
  left: () => WatchSignal[]
  /** The iPhone plays in its own fullscreen and only a pause tells that it was closed. */
  paused: () => WatchSignal[]
}

export function createWatchTracker({
  exact,
  pauseIsExit,
}: {
  /** The player reports its time. */
  exact: boolean
  pauseIsExit: boolean
}): WatchTracker {
  let target: WatchTarget | null = null
  let now = 0
  let marked = false
  let offered = false

  function left(): WatchSignal[] {
    if (!target || now < target.endsAt) return []
    marked = true
    offered = true
    return [exact ? 'finished' : 'maybe']
  }

  return {
    setTarget: (value) => {
      target = value
    },
    time: (seconds) => {
      const before = now
      now = seconds
      if (!exact || !target) return []
      if (before >= target.endsAt && seconds < RESTART_S) {
        const signals: WatchSignal[] = marked ? ['next'] : ['watched', 'next']
        marked = false
        offered = false
        return signals
      }
      if (marked || seconds < target.quietAt) return []
      marked = true
      return ['watched']
    },
    left,
    // Once per episode: after an Undo, pausing in the last minutes must not ask again.
    paused: () => (pauseIsExit && !offered ? left() : []),
  }
}

/** One message of Player 3 to the page around it; null for everything else it sends. */
export function readPlayerEvent(data: unknown): { event: string; seconds: number } | null {
  let message = data
  if (typeof data === 'string') {
    try {
      message = JSON.parse(data)
    } catch {
      return null
    }
  }
  if (typeof message !== 'object' || message === null) return null
  const { event, time } = message as { event?: unknown; time?: unknown }
  if (typeof time !== 'number' || !Number.isFinite(time) || time < 0) return null
  return typeof event === 'string' ? { event, seconds: time } : null
}

/** Only what tells where the video is. */
export function readPlayerMessage(
  data: unknown,
): { type: 'play' | 'pause' | 'time'; seconds: number } | null {
  const message = readPlayerEvent(data)
  if (!message) return null
  const { event, seconds } = message
  if (event === 'play' || event === 'pause') return { type: event, seconds }
  return event === 'timeupdate' ? { type: 'time', seconds } : null
}

/** iPhones open any video in the system's own player, which the page can't see closing. */
export const pauseMeansExit = (userAgent = navigator.userAgent): boolean =>
  /iPhone|iPod/.test(userAgent)
