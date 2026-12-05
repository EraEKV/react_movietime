import type { MediaType } from '../types/media'

interface KinopoiskOptions {
  tmdbId: number
  imdbId?: string | null
  mediaType: MediaType
  signal?: AbortSignal
}

async function fromProxy(
  tmdbId: number,
  imdbId: string | null | undefined,
  signal?: AbortSignal,
): Promise<number | null> {
  const param = imdbId ? `imdb=${imdbId}` : `tmdb=${tmdbId}`
  const res = await fetch(`/api/kinopoisk?${param}`, { signal })
  if (!res.ok) return null
  const data = await res.json()
  return data?.kpId ?? null
}

async function fromWikidata(tmdbId: number, signal?: AbortSignal): Promise<number | null> {
  const query = `
    SELECT ?kpId WHERE {
      ?item wdt:P4947 "${tmdbId}" .
      ?item wdt:P2603 ?kpId .
    }
    LIMIT 1
  `

  const url =
    'https://query.wikidata.org/sparql?' +
    new URLSearchParams({ query, format: 'json' })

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
}

export async function getKinopoiskId({
  tmdbId,
  imdbId,
  signal,
}: KinopoiskOptions): Promise<number | null> {
  try {
    const fromKp = await fromProxy(tmdbId, imdbId, signal)
    if (fromKp) return fromKp
  } catch {
    // proxy unavailable or KP_TOKEN not set
  }

  try {
    return await fromWikidata(tmdbId, signal)
  } catch {
    return null
  }
}

export function kinopoiskUrl(kpId: number): string {
  return `https://www.kinopoisk.ru/film/${kpId}/`
}
