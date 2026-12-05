const KP_UPSTREAM = 'https://kinopoiskapiunofficial.tech/api/v2.2/films'

export const kpToken = (): string | undefined => process.env.KP_TOKEN

export interface KpRequest {
  upstream: string
}

const IMDB = /^tt\d{1,8}$/

export function parseKpRequest(pathname: string, search: string): KpRequest | null {
  if (pathname !== '/api/kinopoisk') return null

  const input = new URLSearchParams(search)
  const imdbId = input.get('imdb')

  if (!imdbId || !IMDB.test(imdbId)) return null

  return { upstream: `${KP_UPSTREAM}?imdbId=${imdbId}` }
}
