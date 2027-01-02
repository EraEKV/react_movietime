// Pure helpers for library entries: options, labels, building and changing entries.
import i18n, { translatedOption } from '../shared/i18n'
import type { Option } from '../shared/types/common'
import type {
  LibraryChanges,
  LibraryEntry,
  LibraryMedia,
  LibraryStatus,
  SeriesPlace,
} from '../types/library'
import type { MovieBase, SeriesBase } from '../types/tmdb'
import { getYear } from '../shared/lib/format'
import { mediaKey } from './media'
import type { MediaKey, MediaType } from '../types/media'

export const LIBRARY_STATUSES: Option<LibraryStatus>[] = [
  translatedOption('plan', 'status.plan'),
  translatedOption('watching', 'status.watching'),
  translatedOption('completed', 'status.completed'),
  translatedOption('dropped', 'status.dropped'),
]

export const isLibraryStatus = (value: unknown): value is LibraryStatus =>
  LIBRARY_STATUSES.some((s) => s.value === value)

export const statusLabel = (value: LibraryStatus): string => i18n.t(`status.${value}`)

type ScoreStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10

/** Word for a 1–10 score: "Awful" … "Masterpiece". A half keeps the lower word: 9.5 isn't a 10. */
export const scoreWord = (score: number): string =>
  i18n.t(`score.${Math.floor(score) as ScoreStep}`)

export const NOTES_MAX = 500

/** Snapshot of a movie for the library, taken from the details response. */
export function movieToLibraryMedia(movie: MovieBase): LibraryMedia {
  return {
    mediaType: 'movie',
    tmdbId: movie.id,
    title: movie.title,
    posterPath: movie.poster_path,
    year: getYear(movie.release_date),
    genreIds: movie.genres.map((g) => g.id),
    tmdbRating: movie.vote_average || null,
    runtime: movie.runtime || null,
    totalEpisodes: null,
  }
}

export function seriesToLibraryMedia(series: SeriesBase): LibraryMedia {
  return {
    mediaType: 'tv',
    tmdbId: series.id,
    title: series.name,
    posterPath: series.poster_path,
    year: getYear(series.first_air_date),
    genreIds: series.genres.map((g) => g.id),
    tmdbRating: series.vote_average || null,
    runtime: series.episode_run_time[0] ?? null,
    totalEpisodes: series.number_of_episodes || null,
  }
}

/** A new entry. `now` is passed in, so the function stays pure (and testable). */
export function createEntry(media: LibraryMedia, status: LibraryStatus, now: string): LibraryEntry {
  return {
    ...media,
    key: mediaKey(media.mediaType, media.tmdbId),
    status,
    score: null,
    notes: '',
    progress: null,
    addedAt: now,
    updatedAt: now,
    completedAt: status === 'completed' ? now : null,
    order: null,
    kpId: null,
    place: null,
    stoppedAt: null,
    episodeScores: {},
    recommendedAt: null,
  }
}

/**
 * Applies changes immutably. completedAt follows the status: set when an entry becomes
 * completed, kept while it stays completed, cleared when it leaves that status.
 */
export function applyChanges(
  entry: LibraryEntry,
  changes: LibraryChanges,
  now: string,
): LibraryEntry {
  const status = changes.status ?? entry.status
  const completedAt =
    status !== 'completed' ? null : entry.status === 'completed' ? entry.completedAt : now
  // Watched to the end: where the user had stopped no longer matters.
  const stoppedAt =
    status === 'completed'
      ? null
      : changes.stoppedAt !== undefined
        ? changes.stoppedAt
        : entry.stoppedAt
  // The same for the started episode, also when the progress is set by hand. But a completed
  // series can have a place again: someone is watching it once more.
  const finished = status === 'completed' && entry.status !== 'completed'
  const moved = finished || changes.progress !== undefined
  const place = changes.place !== undefined ? changes.place : moved ? null : entry.place
  return { ...entry, ...changes, updatedAt: now, completedAt, stoppedAt, place }
}

/** The key of an episode in `episodeScores`. */
export const episodeKey = (season: number, episode: number): string => `s${season}e${episode}`

/** Saved scores as the app trusts them: known keys, 1–10. */
export function readEpisodeScores(value: unknown): Record<string, number> {
  if (typeof value !== 'object' || value === null) return {}
  return Object.fromEntries(
    Object.entries(value).filter(
      ([key, score]) =>
        /^s\d+e\d+$/.test(key) && typeof score === 'number' && score >= 1 && score <= 10,
    ),
  )
}

/** A saved place as the app trusts it. */
export function readPlace(value: unknown): SeriesPlace | null {
  const { season, episode, minute } = (value ?? {}) as Partial<Record<keyof SeriesPlace, unknown>>
  return Number.isInteger(season) && Number.isInteger(episode) && Number.isInteger(minute)
    ? { season: Number(season), episode: Number(episode), minute: Number(minute) }
    : null
}

/** 0…1 for series with known episode count and progress, otherwise null. */
export function progressRatio(entry: LibraryEntry): number | null {
  if (!entry.progress || !entry.totalEpisodes) return null
  return Math.min(1, entry.progress.watchedEpisodes / entry.totalEpisodes)
}

/* ---------- Search, filters, sort (pure, used by the memoized selector) ---------- */

export type LibrarySort = 'manual' | 'updated' | 'score' | 'title' | 'year' | 'rating'

export const LIBRARY_SORTS: Option<LibrarySort>[] = [
  translatedOption('manual', 'library:sort.manual'),
  translatedOption('updated', 'library:sort.updated'),
  translatedOption('score', 'library:sort.score'),
  translatedOption('title', 'library:sort.title'),
  translatedOption('year', 'library:sort.year'),
  translatedOption('rating', 'library:sort.rating'),
]

export type LibraryTypeFilter = 'all' | MediaType

export const LIBRARY_TYPES: Option<LibraryTypeFilter>[] = [
  translatedOption('all', 'library:types.all'),
  translatedOption('movie', 'library:types.movie'),
  translatedOption('tv', 'library:types.tv'),
]

export type StatusFilter = LibraryStatus | 'all'

export interface LibraryQuery {
  search: string
  status: StatusFilter
  type: LibraryTypeFilter
  /** TMDB genre id as a string, '' for any. */
  genre: string
  sort: LibrarySort
}

const byTitle = (a: LibraryEntry, b: LibraryEntry) => a.title.localeCompare(b.title)
const nullableDesc = (a: number | string | null, b: number | string | null) =>
  a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? 1 : -1

/** The user's own order first; titles never moved follow, newest added on top. */
const byManualOrder = (a: LibraryEntry, b: LibraryEntry) =>
  a.order === b.order
    ? b.addedAt.localeCompare(a.addedAt)
    : a.order === null
      ? 1
      : b.order === null
        ? -1
        : a.order - b.order

const SORTERS: Record<LibrarySort, (a: LibraryEntry, b: LibraryEntry) => number> = {
  manual: byManualOrder,
  updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  score: (a, b) => nullableDesc(a.score, b.score) || byTitle(a, b),
  title: byTitle,
  year: (a, b) => nullableDesc(a.year, b.year) || byTitle(a, b),
  rating: (a, b) => nullableDesc(a.tmdbRating, b.tmdbRating) || byTitle(a, b),
}

/** Returns a new array; `entries` is never mutated (toSorted, not sort). */
export function filterLibrary(entries: LibraryEntry[], query: LibraryQuery): LibraryEntry[] {
  const term = query.search.trim().toLowerCase()
  const genre = query.genre ? Number(query.genre) : null
  return entries
    .filter((e) => query.status === 'all' || e.status === query.status)
    .filter((e) => query.type === 'all' || e.mediaType === query.type)
    .filter((e) => genre === null || e.genreIds.includes(genre))
    .filter((e) => !term || e.title.toLowerCase().includes(term))
    .toSorted(SORTERS[query.sort])
}

/** Season sizes of a series, as /tv/{id} lists them. */
export interface SeasonSize {
  season_number: number
  episode_count: number
}

/**
 * Episodes watched up to S{season}E{episode}: all regular seasons before it plus the
 * episode number. Specials (season 0) don't count towards progress.
 */
export function watchedUpTo(seasons: SeasonSize[], season: number, episode: number): number {
  const before = seasons
    .filter((s) => s.season_number > 0 && s.season_number < season)
    .reduce((sum, s) => sum + s.episode_count, 0)
  return before + episode
}

/** One title's new place in the manual order. */
export interface OrderUpdate {
  key: MediaKey
  order: number
}

/**
 * Moves `movedKey` to where `overKey` is (the usual drag-and-drop result: dropping
 * downwards lands after the target, upwards before it) and returns only the entries whose
 * place changed. Works on the whole library, so it is right even when the screen shows
 * a filtered part of it.
 */
export function reorderUpdates(
  entries: LibraryEntry[],
  movedKey: MediaKey,
  overKey: MediaKey,
): OrderUpdate[] {
  const ordered = entries.toSorted(byManualOrder)
  const from = ordered.findIndex((e) => e.key === movedKey)
  const to = ordered.findIndex((e) => e.key === overKey)
  if (from === -1 || to === -1 || from === to) return []

  const next = ordered.slice()
  const [moved] = next.splice(from, 1)
  if (moved) next.splice(to, 0, moved)
  return next.flatMap((entry, index) =>
    entry.order === index ? [] : [{ key: entry.key, order: index }],
  )
}
