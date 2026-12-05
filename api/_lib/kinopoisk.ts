export const kpToken = (): string | undefined => process.env.KP_TOKEN
export const kpApiKey = (): string | undefined => process.env.KP_API_KEY

const IMDB = /^tt\d{1,8}$/

export function validateImdbId(pathname: string, search: string): string | null {
  if (pathname !== '/api/kinopoisk') return null
  const imdbId = new URLSearchParams(search).get('imdb')
  if (!imdbId || !IMDB.test(imdbId)) return null
  return imdbId
}

async function fetchJson(url: string, token: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { 'X-API-KEY': token, 'Content-Type': 'application/json' },
  })
  if (!res.ok) return null
  return res.json()
}

export async function resolveKpId(imdbId: string): Promise<number | null> {
  const token = kpToken()
  if (token) {
    try {
      const data = await fetchJson(
        `https://kinopoiskapiunofficial.tech/api/v2.2/films?imdbId=${imdbId}`,
        token,
      )
      const id = (data as { items?: { kinopoiskId?: number }[] })?.items?.[0]?.kinopoiskId
      if (id) return id
    } catch { /* try next */ }
  }

  const apiKey = kpApiKey()
  if (apiKey) {
    try {
      const params = new URLSearchParams({
        limit: '1',
        page: '1',
        'externalId.imdb': imdbId,
      })
      params.append('selectFields', 'id')
      const data = await fetchJson(
        `https://api.poiskkino.dev/v1.5/movie?${params}`,
        apiKey,
      )
      const id = (data as { docs?: { id?: number }[] })?.docs?.[0]?.id
      if (id) return id
    } catch { /* fall through */ }
  }

  return null
}
