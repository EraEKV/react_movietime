import type { Player } from '../types/player'
import { parsePlayers } from '../utils/players'

/**
 * The list behind iframe.cloud/see. It allows any site to ask, but only answers browsers, so
 * this request can't go through our server.
 */
const API_URL = 'https://fbphdplay.top/api/players'
const ATTEMPTS = 3
const TIMEOUT_MS = 5000
/** No answer for this long: ask again without giving up on the first request. */
const PATIENCE_MS = 1500
const RETRY_MS = 400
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
 * The players that have a title. The API is often slow or fails for a moment, so it is asked up
 * to three times and the first answer wins. An empty list (nothing found, or no answer at all)
 * means: show the page with all the players.
 */
export async function loadPlayers(kpId: number, signal?: AbortSignal): Promise<Player[]> {
  const saved = kept.get(kpId)
  if (saved && saved.until > Date.now()) return saved.players

  // By hand: AbortSignal.any and .timeout are missing in older TV browsers.
  const controller = new AbortController()
  const stop = () => controller.abort()
  signal?.addEventListener('abort', stop)
  const timers: ReturnType<typeof setTimeout>[] = [
    setTimeout(stop, TIMEOUT_MS + PATIENCE_MS * (ATTEMPTS - 1)),
  ]
  try {
    throwIfAborted(signal)
    const players = await new Promise<Player[]>((resolve) => {
      let started = 0
      let failed = 0
      const start = () => {
        if (started === ATTEMPTS || controller.signal.aborted) return
        started++
        timers.push(setTimeout(start, PATIENCE_MS))
        ask(kpId, controller.signal).then(resolve, () => {
          failed++
          if (failed === ATTEMPTS || controller.signal.aborted) resolve([])
          // A failure usually lasts for a moment: right away the answer would be the same.
          else timers.push(setTimeout(start, RETRY_MS))
        })
      }
      start()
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
