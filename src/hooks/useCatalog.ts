import { tmdbGetAll, withLanguage } from '../shared/api/tmdb'
import type { MediaSummary, MediaType } from '../types/media'
import type { MovieListItem, Paginated, SeriesListItem } from '../types/tmdb'
import {
  halfPage,
  mergeCatalogPages,
  mixCatalogPages,
  tmdbPagesFor,
  type CatalogResult,
  type PageSize,
} from '../utils/catalog'
import { catalogPath, isAnimeQuery, type CatalogFilters, type CatalogKind } from '../utils/filters'
import { fromMovie, fromSeries } from '../utils/media'
import { rankMovies, rankSeries, searchLanguage } from '../utils/search'
import { useRequest, type FetchState } from '../shared/hooks/useRequest'
import { useTmdbLanguage } from '../shared/hooks/useTmdbLanguage'

interface CatalogRequest {
  mediaType: CatalogKind
  filters: CatalogFilters
  query: string
  page: number
  size: PageSize
}

/**
 * One app page of a catalog. With 40 or 60 per page it loads 2 or 3 TMDB pages in
 * parallel (Promise.all) under one AbortController, and merges them. Search results are
 * re-ranked within each TMDB page (see titleScore): TMDB orders them by text match alone,
 * which puts obscure exact matches first.
 *
 * The request key is the joined list of TMDB paths: it changes exactly when the query,
 * a filter, the page or the size changes, so the same params never fetch twice and an
 * outdated response is ignored (see useRequest).
 */
export function useCatalog({
  mediaType,
  filters,
  query,
  page,
  size,
}: CatalogRequest): FetchState<CatalogResult> {
  const uiLanguage = useTmdbLanguage()
  // The word "anime" browses a kind of titles: no title to match, so no ranking by it either.
  const search = query !== '' && !isAnimeQuery(query)
  const language = search ? searchLanguage(query, uiLanguage) : uiLanguage
  const half = halfPage(page, size)
  const pathsOf = (kind: MediaType, pages: number[]) =>
    pages.map((tmdbPage) => withLanguage(catalogPath(kind, filters, query, tmdbPage), language))
  const paths =
    mediaType === 'all'
      ? [...pathsOf('movie', half.pages), ...pathsOf('tv', half.pages)]
      : pathsOf(mediaType, tmdbPagesFor(page, size))

  return useRequest(paths.join('\n'), async (_key, signal) => {
    // Two functions instead of a cast: TypeScript checks each normalizer against its type.
    const movies = async (from: string[]): Promise<Paginated<MediaSummary>[]> =>
      (await tmdbGetAll<Paginated<MovieListItem>>(from, { signal })).map((p) => ({
        ...p,
        results: (search ? rankMovies(query, p.results) : p.results).map(fromMovie),
      }))
    const series = async (from: string[]): Promise<Paginated<MediaSummary>[]> =>
      (await tmdbGetAll<Paginated<SeriesListItem>>(from, { signal })).map((p) => ({
        ...p,
        results: (search ? rankSeries(query, p.results) : p.results).map(fromSeries),
      }))
    if (mediaType === 'all') {
      const count = half.pages.length
      const [films, shows] = await Promise.all([
        movies(paths.slice(0, count)),
        series(paths.slice(count)),
      ])
      return mixCatalogPages(films, shows, half.from, size)
    }
    return mergeCatalogPages(await (mediaType === 'movie' ? movies : series)(paths), size)
  })
}
