import type { MediaKey, MediaType } from './media'

export type LibraryStatus = 'plan' | 'watching' | 'completed' | 'dropped'

/** Series progress: the last watched episode. */
export interface SeriesProgress {
  season: number
  episode: number
  /** Episodes watched up to and including this one (regular seasons only). */
  watchedEpisodes: number
}

/** The episode that was started and not finished, and how far. */
export interface SeriesPlace {
  season: number
  episode: number
  /** Whole minutes; 0 when the player doesn't tell the time. */
  minute: number
}

/**
 * A snapshot of the title, saved with the entry so the library renders
 * without a TMDB request per row (see docs/DATA_MODEL.md).
 */
export interface LibraryMedia {
  mediaType: MediaType
  tmdbId: number
  title: string
  posterPath: string | null
  /** "1999" or null. */
  year: string | null
  genreIds: number[]
  tmdbRating: number | null
  /** Minutes: movie runtime or a typical episode. */
  runtime: number | null
  /** Series only. */
  totalEpisodes: number | null
}

/**
 * `users/{uid}/library/{key}` for signed-in users, `localStorage` for guests.
 * In the app (and in Redux) dates are ISO strings: Firestore Timestamps are converted in
 * the service, because the store must only hold serializable data.
 */
export interface LibraryEntry extends LibraryMedia {
  key: MediaKey
  status: LibraryStatus
  /** 1–10, or null when not scored. */
  score: number | null
  notes: string
  progress: SeriesProgress | null
  addedAt: string
  updatedAt: string
  completedAt: string | null
  /** Place in the user's own order (0 = first); null until the title is first moved. */
  order: number | null
  /** Kinopoisk id the user chose for the player (typed in or corrected); null = look it up. */
  kpId: number | null
  /** Series only: where the user stopped; null when nothing is started. */
  place: SeriesPlace | null
  /** Minute where the user stopped the movie in the player; null once watched or not set. */
  stoppedAt: number | null
  /** Series only: 1–10 for single episodes, by "s2e3". */
  episodeScores: Record<string, number>
  /** Since when the person recommends the title to friends; null = they don't. */
  recommendedAt: string | null
}

/** What the user can change on an entry. */
export type LibraryChanges = Partial<
  Pick<
    LibraryEntry,
    | 'status'
    | 'score'
    | 'notes'
    | 'progress'
    | 'kpId'
    | 'stoppedAt'
    | 'place'
    | 'episodeScores'
    | 'recommendedAt'
  >
>
