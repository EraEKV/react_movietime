const KP_UPSTREAM = 'https://api.kinopoisk.dev/v1.4/movie'

export const kpToken = (): string | undefined => process.env.KP_TOKEN

export interface KpRequest {
  upstream: string
}

export function parseKpRequest(pathname: string, search: string): KpRequest | null {
  if (pathname !== '/api/kinopoisk') return null

  const input = new URLSearchParams(search)
  const tmdbId = input.get('tmdb')
  if (!tmdbId || !/^\d{1,9}$/.test(tmdbId)) return null

  const params = new URLSearchParams()
  params.set('limit', '1')
  params.set('page', '1')
  params.append('selectFields', 'id')
  params.append('externalId.tmdb', tmdbId)

  return { upstream: `${KP_UPSTREAM}?${params.toString()}` }
}
