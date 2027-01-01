// When the closing credits start, from TheIntroDB (theintrodb.org): a free, volunteer-made
// database that is asked by TMDB id.

export interface CreditsTarget {
  tmdbId: number
  /** Both set for an episode, both null for a film. */
  season: number | null
  episode: number | null
}

export interface CreditsStart {
  /** Seconds from the start of the video; null when nobody has added it yet. */
  startsAt: number | null
}

const readNumber = (value: string | null, max: number): number | null => {
  const number = value && /^\d{1,8}$/.test(value) ? Number(value) : 0
  return number >= 1 && number <= max ? number : null
}

/** ?id=603 or ?id=1396&season=2&episode=3; null for anything else. */
export function readTarget(url: string): CreditsTarget | null {
  const params = new URL(url).searchParams
  const tmdbId = readNumber(params.get('id'), 10_000_000)
  if (!tmdbId) return null
  if (!params.has('season') && !params.has('episode')) {
    return { tmdbId, season: null, episode: null }
  }
  const season = readNumber(params.get('season'), 1000)
  const episode = readNumber(params.get('episode'), 10_000)
  return season && episode ? { tmdbId, season, episode } : null
}

/** The first credits segment in TheIntroDB's answer. */
export function parseCredits(data: unknown): CreditsStart {
  const segments = (data as { credits?: unknown } | null)?.credits
  const starts = (Array.isArray(segments) ? segments : [])
    .map((segment) => (segment as { start_ms?: unknown } | null)?.start_ms)
    .filter((start): start is number => typeof start === 'number' && start > 0)
  return { startsAt: starts.length > 0 ? Math.round(Math.min(...starts) / 1000) : null }
}
