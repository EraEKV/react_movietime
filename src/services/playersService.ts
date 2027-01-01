import type { Player } from '../types/player'
import { parsePlayers } from '../utils/players'

/**
 * The list behind iframe.cloud/see. It allows any site to ask, but only answers browsers, so
 * this request can't go through our server.
 */
const API_URL = 'https://fbphdplay.top/api/players'
const TIMEOUT_MS = 5000
/**
 * When to ask, counted from the first time. The API goes silent for 10-15 seconds now and then,
 * and sooner when it is asked often, so there are few attempts and they are spread out.
 */
const ASK_AT_MS = [0, 1500, 4500, 8500, 13_000]
/** The addresses are signed, so they aren't kept for long. */
const KEEP_MS = 20 * 60 * 1000

const kept = new Map<number, { players: Player[]; until: number }>()

/** signal.throwIfAborted() is too new for some TVs as well. */
function throwIfAborted(signal: AbortSignal | undefined) {
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
}

async function ask(kpId: number, signal: AbortSignal): Promise<Player[]> {
  const response = await fetch(`${API_URL}?kinopoisk=${kpId}`, {
    signal,
    referrerPolicy: 'no-referrer',
  })
  if (!response.ok) throw new Error(`Players: ${response.status}`)
  return parsePlayers(await response.json())
}

/**
 * The players that have a title: the first answer wins. An empty list (nothing found, or no
 * answer at all) means: show the page with all the players.
 */
export async function loadPlayers(kpId: number, signal?: AbortSignal): Promise<Player[]> {
  const saved = kept.get(kpId)
  if (saved && saved.until > Date.now()) return saved.players

  throwIfAborted(signal)
  // By hand: AbortSignal.any and .timeout are missing in older TV browsers.
  const controller = new AbortController()
  const stop = () => controller.abort()
  signal?.addEventListener('abort', stop)
  const timers: ReturnType<typeof setTimeout>[] = []
  try {
    const players = await new Promise<Player[]>((resolve) => {
      let failed = 0
      const attempt = () =>
        ask(kpId, controller.signal).then(resolve, () => {
          failed++
          if (failed === ASK_AT_MS.length || controller.signal.aborted) resolve([])
        })
      for (const at of ASK_AT_MS) {
        if (at === 0) void attempt()
        else timers.push(setTimeout(() => void attempt(), at))
      }
      // Requests that hang count for nothing once the last one has had its time.
      timers.push(setTimeout(() => resolve([]), Math.max(...ASK_AT_MS) + TIMEOUT_MS))
      signal?.addEventListener('abort', () => resolve([]))
    })
    throwIfAborted(signal)
    if (players.length > 0) kept.set(kpId, { players, until: Date.now() + KEEP_MS })
    return players
  } finally {
    timers.forEach(clearTimeout)
    signal?.removeEventListener('abort', stop)
    stop()
  }
}

/** For tests: every one starts with nothing kept. */
export const forgetPlayers = () => kept.clear()
