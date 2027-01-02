// Page size math for the catalog. TMDB always returns 20 titles per page; the app offers
// 20, 40 or 60 by loading 1, 2 or 3 consecutive TMDB pages for one app page.
import { MAX_PAGE } from '../shared/api/tmdb'
import type { Option } from '../shared/types/common'
import type { MediaSummary } from '../types/media'
import type { Paginated } from '../types/tmdb'
import { interleave } from './interleave'
import { uniqueById } from './media'

const TMDB_PAGE_SIZE = 20

export type PageSize = 20 | 40 | 60
export const DEFAULT_PAGE_SIZE: PageSize = 20
export const PAGE_SIZE_OPTIONS: Option<`${PageSize}`>[] = [
  { value: '20', label: '20' },
  { value: '40', label: '40' },
  { value: '60', label: '60' },
]

export function parsePageSize(value: string | null): PageSize {
  return value === '40' ? 40 : value === '60' ? 60 : DEFAULT_PAGE_SIZE
}

const tmdbPagesPerPage = (size: PageSize) => size / TMDB_PAGE_SIZE

/** Last reachable app page: TMDB serves at most 500 pages. */
export function maxCatalogPage(size: PageSize): number {
  return Math.ceil(MAX_PAGE / tmdbPagesPerPage(size))
}

/** TMDB pages behind one app page: size 40, page 3 → TMDB pages 5 and 6. */
export function tmdbPagesFor(page: number, size: PageSize): number[] {
  const perPage = tmdbPagesPerPage(size)
  const first = (page - 1) * perPage + 1
  return Array.from({ length: perPage }, (_, i) => first + i).filter((p) => p <= MAX_PAGE)
}

/**
 * The app page that still shows the first title of the current one after a size change:
 * title #41 is on page 3 with size 20 and on page 2 with size 40.
 */
export function pageAfterResize(page: number, from: PageSize, to: PageSize): number {
  return Math.floor(((page - 1) * from) / to) + 1
}

export interface CatalogResult {
  items: MediaSummary[]
  /** App pages (already divided by the page size and capped at TMDB's 500). */
  totalPages: number
  totalResults: number
}

/** Joins the TMDB pages of one app page into a single result. */
export function mergeCatalogPages(pages: Paginated<MediaSummary>[], size: PageSize): CatalogResult {
  const first = pages[0]
  const tmdbTotalPages = Math.min(first?.total_pages ?? 0, MAX_PAGE)
  return {
    items: uniqueById(pages.flatMap((page) => page.results)),
    totalPages: Math.ceil(tmdbTotalPages / tmdbPagesPerPage(size)),
    totalResults: first?.total_results ?? 0,
  }
}

/* ---------- Movies and series together ---------- */

/**
 * Where an app page of both kinds lies in the list of each: half of it comes from either. The
 * half may start in the middle of a TMDB page, so the pages and the cut are told apart.
 */
export function halfPage(page: number, size: PageSize): { pages: number[]; from: number } {
  const half = size / 2
  const first = (page - 1) * half
  const firstPage = Math.floor(first / TMDB_PAGE_SIZE) + 1
  const lastPage = Math.floor((first + half - 1) / TMDB_PAGE_SIZE) + 1
  return {
    pages: Array.from({ length: lastPage - firstPage + 1 }, (_, i) => firstPage + i).filter(
      (p) => p <= MAX_PAGE,
    ),
    from: first % TMDB_PAGE_SIZE,
  }
}

/** Last reachable page of both kinds: each list ends after TMDB's 500 pages. */
export const maxMixedPage = (size: PageSize): number =>
  Math.ceil((MAX_PAGE * TMDB_PAGE_SIZE) / (size / 2))

/** Takes the halves of one app page and puts a movie and a series in turn. */
export function mixCatalogPages(
  movies: Paginated<MediaSummary>[],
  series: Paginated<MediaSummary>[],
  from: number,
  size: PageSize,
): CatalogResult {
  const half = size / 2
  const cut = (pages: Paginated<MediaSummary>[]) =>
    uniqueById(pages.flatMap((page) => page.results)).slice(from, from + half)
  const reachable = (pages: Paginated<MediaSummary>[]) =>
    Math.min(pages[0]?.total_results ?? 0, MAX_PAGE * TMDB_PAGE_SIZE)
  return {
    items: interleave(cut(movies), cut(series)),
    totalPages: Math.ceil(Math.max(reachable(movies), reachable(series)) / half),
    totalResults: (movies[0]?.total_results ?? 0) + (series[0]?.total_results ?? 0),
  }
}
