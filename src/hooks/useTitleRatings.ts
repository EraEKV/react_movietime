import type { TitleRatings } from '../../api/_lib/omdb'
import { useRequest } from '../shared/hooks/useRequest'

/** IMDb, Rotten Tomatoes and Metacritic for a title (api/ratings.ts); null skips the request. */
export function useTitleRatings(imdbId: string | null | undefined) {
  return useRequest<TitleRatings>(imdbId || null, async (id, signal) => {
    const response = await fetch(`/api/ratings?imdb=${id}`, { signal })
    if (!response.ok) throw new Error('ratings-unavailable')
    return (await response.json()) as TitleRatings
  })
}
