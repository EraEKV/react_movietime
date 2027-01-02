import { useState } from 'react'
import { useAppDispatch } from '../store/hooks'
import { markEpisodeWatched, markMovieWatched, type UndoWatched } from '../store/watchedThunks'
import type { LibraryMedia } from '../types/library'
import type { EpisodeRef } from '../types/player'
import { firstNumber, progressAt } from '../utils/episodes'
import { episodeKey, type SeasonSize } from '../utils/library'
import { mediaKey } from '../utils/media'
import type { Season } from './useEpisodeRatings'
import { useLibrary, useLibraryEntry } from './useLibrary'

interface Watching {
  media: LibraryMedia
  series?: { sizes: SeasonSize[]; over: boolean }
  seasons: Season[]
  /** Null for a film, or when nobody can say which episode plays. */
  current: EpisodeRef | null
}

/** Marks what is being watched as watched, with the way back, and its score. */
export function useWatchedMark({ media, series, seasons, current }: Watching) {
  const dispatch = useAppDispatch()
  const { update } = useLibrary()
  const key = mediaKey(media.mediaType, media.tmdbId)
  const entry = useLibraryEntry(key)
  const [undo, setUndo] = useState<{ run: UndoWatched } | null>(null)
  const film = media.mediaType === 'movie'

  async function mark() {
    let done: UndoWatched | null
    if (film) {
      done = await dispatch(markMovieWatched(media))
    } else {
      if (!current || !series) return
      const progress = progressAt(series.sizes, current, firstNumber(seasons, current.season))
      done = await dispatch(
        markEpisodeWatched(media, progress, series.over && isLast(seasons, current)),
      )
    }
    // Null: marked before. The way back from the first mark stays.
    if (done) setUndo({ run: done })
  }

  function takeBack() {
    void undo?.run()
    setUndo(null)
  }

  function rate(value: number | null) {
    if (film) return void update(key, { score: value })
    if (!current || !entry) return
    const { [episodeKey(current.season, current.episode)]: _old, ...others } = entry.episodeScores
    void update(key, {
      episodeScores:
        value === null
          ? others
          : { ...others, [episodeKey(current.season, current.episode)]: value },
    })
  }

  const score = film
    ? (entry?.score ?? null)
    : current
      ? (entry?.episodeScores[episodeKey(current.season, current.episode)] ?? null)
      : null

  return {
    mark,
    /** Null when there is nothing to take back. */
    takeBack: undo && takeBack,
    /** Another video: what was marked before stays as it is. */
    forget: () => setUndo(null),
    score,
    rate,
  }
}

/** The very last episode of all the regular seasons, aired or not. */
function isLast(seasons: Season[], ref: EpisodeRef): boolean {
  const last = seasons[seasons.length - 1]
  return (
    last?.number === ref.season && last.episodes[last.episodes.length - 1]?.number === ref.episode
  )
}
