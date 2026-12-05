const KP_UPSTREAM = 'https://api.kinopoisk.dev/v1.4/movie'

export const kpToken = (): string | undefined => process.env.KP_TOKEN

export interface KpRequest {
  upstream: string
}

const DIGITS = /^\d{1,9}$/
const IMDB = /^tt\d{1,8}$/

export function parseKpRequest(pathname: string, search: string): KpRequest | null {
  if (pathname !== '/api/kinopoisk') return null

  const input = new URLSearchParams(search)
  const imdbId = input.get('imdb')
  const tmdbId = input.get('tmdb')

  if (!imdbId && !tmdbId) return null
  if (imdbId && !IMDB.test(imdbId)) return null
  if (tmdbId && !DIGITS.test(tmdbId)) return null

  const params = new URLSearchParams()
  params.set('limit', '1')
  params.set('page', '1')
  params.append('selectFields', 'id')

  if (imdbId) params.append('externalId.imdb', imdbId)
  else if (tmdbId) params.append('externalId.tmdb', tmdbId)

  return { upstream: `${KP_UPSTREAM}?${params.toString()}` }
}
