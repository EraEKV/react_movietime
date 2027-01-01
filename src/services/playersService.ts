import type { Player } from '../types/player'
import { parsePlayers } from '../utils/players'

/**
 * The list behind iframe.cloud/see. It allows any site to ask, but only answers browsers, so
 * this request can't go through our server.
 */
const API_URL = 'https://fbphdplay.top/api/players'
const ATTEMPTS = 3
const TIMEOUT_MS = 4000

/**
 * The players that have a title. The API often fails for a moment, so it is asked again. An
 * empty list (nothing found, or no answer at all) means: show the page with all the players.
 */
export async function loadPlayers(kpId: number, signal?: AbortSignal): Promise<Player[]> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    // By hand: AbortSignal.any and .timeout are missing in older TV browsers.
    const controller = new AbortController()
    const stop = () => controller.abort()
    const timer = setTimeout(stop, TIMEOUT_MS)
    if (signal?.aborted) stop()
    signal?.addEventListener('abort', stop)
    try {
      const response = await fetch(`${API_URL}?kinopoisk=${kpId}`, {
        signal: controller.signal,
        referrerPolicy: 'no-referrer',
      })
      if (response.ok) return parsePlayers(await response.json())
    } catch (error) {
      if (signal?.aborted) throw error
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', stop)
    }
  }
  return []
}
