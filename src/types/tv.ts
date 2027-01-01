import type { MediaKey } from './media'
import type { EpisodeRef } from './player'

/** What the linked TV shows now. */
export interface TvNow {
  mediaKey: MediaKey
  title: string
  kpId: number
  /** Null for a film, and for a series sent without choosing an episode. */
  episode: EpisodeRef | null
  /** Null: the page with all the players. */
  player: number | null
  translation: string | null
  /** When it was sent (ms): the same title sent again is a new value. */
  sentAt: number
}

/** What was watched to the end on the TV, until a phone puts it into the library. */
export interface TvWatched {
  mediaKey: MediaKey
  episode: EpisodeRef | null
  at: number
}

export interface LinkedTv {
  code: string
  now: TvNow | null
  watched: TvWatched | null
}
