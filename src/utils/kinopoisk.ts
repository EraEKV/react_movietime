import type { MediaType } from '../types/media'

interface KinopoiskOptions {
  tmdbId: number
  imdbId?: string | null
  mediaType: MediaType
  signal?: AbortSignal
}

async function fromProxy(
  imdbId: string,
  signal?: AbortSignal,
): Promise<number | null> {
  const res = await fetch(`/api/kinopoisk?imdb=${imdbId}`, { signal })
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
    const wd = await fromWikidata(tmdbId, signal)
    if (wd) return wd
  } catch { /* try next */ }

  if (imdbId) {
    try {
      const kp = await fromProxy(imdbId, signal)
      if (kp) return kp
    } catch { /* fall through to manual */ }
  }

  return null
}

export function kinopoiskUrl(kpId: number): string {
  return `https://www.kinopoisk.ru/film/${kpId}/`
}
