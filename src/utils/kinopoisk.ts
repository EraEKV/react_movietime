import type { MediaType } from '../types/media'

/** Wikidata properties: TMDB movie ID (P4947), TMDB TV series ID (P4983). */
const TMDB_PROPERTY: Record<MediaType, string> = { movie: 'P4947', tv: 'P4983' }

/** Kinopoisk film ID (P2603) of the title with this TMDB id, via the Wikidata SPARQL endpoint. */
export async function searchWikidata(
  mediaType: MediaType,
  tmdbId: number,
  signal?: AbortSignal,
): Promise<number | null> {
  const query = `
    SELECT ?kpId WHERE {
      ?item wdt:${TMDB_PROPERTY[mediaType]} "${tmdbId}" .
      ?item wdt:P2603 ?kpId .
    }
    LIMIT 1
  `

  const url = 'https://query.wikidata.org/sparql?' + new URLSearchParams({ query, format: 'json' })

  try {
    const res = await fetch(url, {
      headers: {
        Accept: 'application/sparql-results+json',
        'User-Agent': 'Movietime/1.0',
      },
      signal,
    })
    if (!res.ok) return null
    const data = await res.json()
    const value = data?.results?.bindings?.[0]?.kpId?.value
    return value ? Number(value) : null
  } catch {
    return null
  }
}

export async function searchKpApi(imdbId: string, signal?: AbortSignal): Promise<number | null> {
  try {
    const res = await fetch(`/api/kinopoisk?imdb=${imdbId}`, { signal })
    if (!res.ok) return null
    const data = await res.json()
    return data?.kpId ?? null
  } catch {
    return null
  }
}

/**
 * A Kinopoisk id from what the user typed: the number itself or a kinopoisk.ru link
 * (https://www.kinopoisk.ru/film/301/ or …/series/404900/). Null when it is neither.
 */
export function parseKpId(input: string): number | null {
  const text = input.trim()
  const match = /^\d+$/.test(text) ? [text, text] : /\/(?:film|series)\/(\d+)/.exec(text)
  const id = match ? Number(match[1]) : NaN
  return Number.isSafeInteger(id) && id > 0 && id < 100_000_000 ? id : null
}
