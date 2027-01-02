import { endpoints } from '../shared/api/tmdb'
import { useFetch } from '../shared/hooks/useFetch'
import type { MediaType } from '../types/media'

/** The wide picture of a title. Plans and the library keep only its poster. */
export function useTitleBackdrop(title: { mediaType: MediaType; tmdbId: number } | null) {
  const path = title
    ? title.mediaType === 'movie'
      ? endpoints.movieSummary(title.tmdbId)
      : endpoints.seriesSummary(title.tmdbId)
    : null
  const details = useFetch<{ backdrop_path: string | null }>(path)
  return details.data?.backdrop_path ?? null
}
