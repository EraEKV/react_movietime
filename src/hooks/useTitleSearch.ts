import { endpoints, tmdbGet, withLanguage } from '../shared/api/tmdb'
import type { MediaSummary } from '../types/media'
import type { MovieListItem, Paginated, SeriesListItem } from '../types/tmdb'
import { fromMovie, fromSeries } from '../utils/media'
import { animePath, isAnimeQuery } from '../utils/filters'
import { rankSearchHits, searchLanguage } from '../utils/search'
import { useDebouncedValue } from '../shared/hooks/useDebouncedValue'
import { useRequest } from '../shared/hooks/useRequest'
import { useTmdbLanguage } from '../shared/hooks/useTmdbLanguage'

export const MIN_LENGTH = 2

/**
 * Movies and series matching `query` in one list, ranked so the titles people mean come
 * first, whatever their kind (two TMDB requests, one AbortSignal).
 */
export async function searchTitles(
  query: string,
  language: string,
  signal?: AbortSignal,
): Promise<MediaSummary[]> {
  const anime = isAnimeQuery(query)
  const searchIn = anime ? language : searchLanguage(query, language)
  const moviesPath = anime ? animePath('movie') : endpoints.searchMovies({ query })
  const seriesPath = anime ? animePath('tv') : endpoints.searchSeries({ query })
  const [movies, series] = await Promise.all([
    tmdbGet<Paginated<MovieListItem>>(withLanguage(moviesPath, searchIn), {
      signal,
    }),
    tmdbGet<Paginated<SeriesListItem>>(withLanguage(seriesPath, searchIn), {
      signal,
    }),
  ])
  return rankSearchHits(query, movies.results, series.results).map((hit) =>
    hit.kind === 'movie' ? fromMovie(hit.item) : fromSeries(hit.item),
  )
}

/**
 * Searches movies and series at once, debounced so typing "breaking" sends one search, not
 * eight. Queries shorter than 2 letters stay idle.
 */
export function useTitleSearch(query: string) {
  const debounced = useDebouncedValue(query.trim(), 350)
  const language = useTmdbLanguage()
  const key = debounced.length >= MIN_LENGTH ? `${language}|${debounced}` : null

  const state = useRequest(key, (currentKey, signal) =>
    searchTitles(currentKey.slice(language.length + 1), language, signal),
  )

  // While the debounce is pending the old results would be misleading: report loading.
  const pending = query.trim() !== debounced && query.trim().length >= MIN_LENGTH
  return { ...state, pending, tooShort: query.trim().length < MIN_LENGTH }
}
