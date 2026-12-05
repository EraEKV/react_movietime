export async function searchWikidata(tmdbId: number, signal?: AbortSignal): Promise<number | null> {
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

export function kinopoiskUrl(kpId: number): string {
  return `https://www.kinopoisk.ru/film/${kpId}/`
}
