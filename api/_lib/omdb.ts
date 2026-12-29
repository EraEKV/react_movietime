// Ratings of other sites from OMDb (omdbapi.com), one title per request, found by IMDb id.

export const omdbKey = (): string | undefined => process.env.OMDB_API_KEY

export interface TitleRatings {
  /** 0–10. */
  imdb: number | null
  imdbVotes: number | null
  /** Critics, 0–100 %. */
  rottenTomatoes: number | null
  /** 0–100. */
  metacritic: number | null
}

/** The IMDb id from ?imdb=tt0133093; null for anything else, so nothing odd reaches OMDb. */
export function readImdbId(url: string): string | null {
  const id = new URL(url).searchParams.get('imdb')
  return id && /^tt\d{1,9}$/.test(id) ? id : null
}

/** OMDb sends numbers as text ("8.7", "2,100,000", "83%", "73/100") and "N/A" when unknown. */
function toNumber(value: unknown): number | null {
  if (typeof value !== 'string') return null
  const number = Number.parseFloat(value.replaceAll(',', ''))
  return Number.isFinite(number) ? number : null
}

export function parseOmdb(data: unknown): TitleRatings {
  const title = (data ?? {}) as Record<string, unknown>
  const list = Array.isArray(title.Ratings) ? (title.Ratings as Record<string, unknown>[]) : []
  const tomatoes = list.find((item) => item?.Source === 'Rotten Tomatoes')
  return {
    imdb: toNumber(title.imdbRating),
    imdbVotes: toNumber(title.imdbVotes),
    rottenTomatoes: toNumber(tomatoes?.Value),
    metacritic: toNumber(title.Metascore),
  }
}
