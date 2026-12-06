import type { MediaSummary } from '../types/media'
import type {
  CollectionSearchItem,
  MovieListItem,
  PersonSearchItem,
  SeriesListItem,
} from '../types/tmdb'

export interface PersonHit {
  id: number
  name: string
  photoPath: string | null
  /** TMDB's "known for" craft: Acting, Directing, Writing… */
  department: string
}

export interface CollectionHit {
  id: number
  name: string
  posterPath: string | null
}

/** Everything the header search offers for one query. */
export interface SiteSearchData {
  titles: MediaSummary[]
  people: PersonHit[]
  collections: CollectionHit[]
}

/** How many rows each group gets in the dropdown: it must stay a quick jump, not a page. */
export const SEARCH_LIMITS = { titles: 4, people: 3, collections: 2 } as const

export function toPersonHit(item: PersonSearchItem): PersonHit {
  return {
    id: item.id,
    name: item.name,
    photoPath: item.profile_path,
    department: item.known_for_department ?? '',
  }
}

export function toCollectionHit(item: CollectionSearchItem): CollectionHit {
  return { id: item.id, name: item.name, posterPath: item.poster_path }
}

/** Cuts every group to its share of the dropdown. */
export function limitHits(data: SiteSearchData): SiteSearchData {
  return {
    titles: data.titles.slice(0, SEARCH_LIMITS.titles),
    people: data.people.slice(0, SEARCH_LIMITS.people),
    collections: data.collections.slice(0, SEARCH_LIMITS.collections),
  }
}

export const hitCount = (data: SiteSearchData) =>
  data.titles.length + data.people.length + data.collections.length

/* ---------- Ranking titles ---------- */

/** Lowercase, ё → е, punctuation and extra spaces gone: "I Am Legend!" → "i am legend". */
export function normalizeTitle(text: string): string {
  return text
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/**
 * How good a search hit is. TMDB orders /search by text match only, so an unknown title
 * that is called exactly "Legend" (2 votes) beats the film everyone means. Here the number
 * of votes (on a log scale: 10 → 1, 1000 → 3, 20 000 → 4.3) carries most weight, an exact
 * title match adds 1.5, a title that starts with the query 0.5, and TMDB's own order is a
 * small tie-breaker.
 */
export function titleScore(
  query: string,
  hit: { title: string; originalTitle?: string; votes?: number },
  index: number,
): number {
  const q = normalizeTitle(query)
  const titles = [hit.title, hit.originalTitle ?? ''].map(normalizeTitle).filter(Boolean)
  const match = titles.some((t) => t === q) ? 1.5 : titles.some((t) => t.startsWith(q)) ? 0.5 : 0
  return Math.log10((hit.votes ?? 0) + 1) + match - index * 0.02
}

type Hit = { item: MovieListItem; kind: 'movie' } | { item: SeriesListItem; kind: 'tv' }

const hitInfo = (hit: Hit) =>
  hit.kind === 'movie'
    ? { title: hit.item.title, originalTitle: hit.item.original_title, votes: hit.item.vote_count }
    : { title: hit.item.name, originalTitle: hit.item.original_name, votes: hit.item.vote_count }

/** Sorts hits best first (stable for equal scores). Each hit keeps its place in TMDB's list. */
function rankHits(query: string, hits: { hit: Hit; index: number }[]) {
  return hits
    .map((entry) => ({ ...entry, score: titleScore(query, hitInfo(entry.hit), entry.index) }))
    .toSorted((a, b) => b.score - a.score)
    .map((entry) => entry.hit)
}

/** Movies and series of one search in one list, the titles people mean first. */
export function rankSearchHits(
  query: string,
  movies: MovieListItem[],
  series: SeriesListItem[],
): Hit[] {
  return rankHits(query, [
    ...movies.map((item, index) => ({ hit: { item, kind: 'movie' as const }, index })),
    ...series.map((item, index) => ({ hit: { item, kind: 'tv' as const }, index })),
  ])
}

/** One kind of title (the catalog search), best first. */
export function rankMovies(query: string, movies: MovieListItem[]): MovieListItem[] {
  return rankSearchHits(query, movies, []).flatMap((hit) =>
    hit.kind === 'movie' ? [hit.item] : [],
  )
}

export function rankSeries(query: string, series: SeriesListItem[]): SeriesListItem[] {
  return rankSearchHits(query, [], series).flatMap((hit) => (hit.kind === 'tv' ? [hit.item] : []))
}

/**
 * TMDB language for a text search. TMDB ranks matches in the request's language first, so
 * "Легенда" with an English interface (en-US) misses Tom Hardy's Legend entirely, while
 * ru-RU finds it first. A Cyrillic query is therefore searched in Russian, where TMDB's
 * translations are most complete, unless it has Kazakh-only letters and the interface is
 * Kazakh. Anything else uses the interface language.
 */
export function searchLanguage(query: string, uiLanguage: string): string {
  if (uiLanguage === 'kk-KZ' && /[әғқңөұүһі]/i.test(query)) return uiLanguage
  return /\p{Script=Cyrillic}/u.test(query) ? 'ru-RU' : uiLanguage
}
