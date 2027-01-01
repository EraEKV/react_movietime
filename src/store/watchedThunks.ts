import { aboutTitle, track } from '../services/analytics'
import type { LibraryChanges, LibraryMedia, SeriesProgress } from '../types/library'
import type { MediaKey } from '../types/media'
import type { EpisodeRef } from '../types/player'
import { watchedChanges } from '../utils/episodes'
import { mediaKey } from '../utils/media'
import {
  addToLibrary,
  removeFromLibrary,
  selectLibraryEntry,
  selectLibraryStatus,
  updateLibraryEntry,
} from './librarySlice'
import type { AppThunk } from './store'

/** Puts the library back as it was before the mark. */
export type UndoWatched = () => Promise<void>

/** Saves `changes` (adding the title when it is new) and returns how to undo them. */
const change =
  (media: LibraryMedia, changes: LibraryChanges): AppThunk<Promise<UndoWatched>> =>
  async (dispatch, getState) => {
    const key = mediaKey(media.mediaType, media.tmdbId)
    track('finish', aboutTitle(key))
    const before = selectLibraryEntry(getState(), key)
    if (!before) {
      await dispatch(addToLibrary(media, changes.status, changes))
      return async () => void (await dispatch(removeFromLibrary(key)))
    }
    await dispatch(updateLibraryEntry(key, changes))
    const { status, progress, stoppedAt, place } = before
    return () => dispatch(updateLibraryEntry(key, { status, progress, stoppedAt, place }))
  }

/**
 * An episode was watched to the end. Null when there is nothing to mark: an old episode again,
 * a series completed before, or a library that hasn't loaded (adding then would overwrite the
 * entry's score and notes).
 */
export const markEpisodeWatched =
  (
    media: LibraryMedia,
    progress: SeriesProgress,
    last: boolean,
  ): AppThunk<Promise<UndoWatched | null>> =>
  async (dispatch, getState) => {
    if (selectLibraryStatus(getState()) !== 'ready') return null
    const entry = selectLibraryEntry(getState(), mediaKey('tv', media.tmdbId))
    const changes = watchedChanges(entry, progress, last)
    const { season, episode } = progress
    const started = entry?.place?.season === season && entry.place.episode === episode
    // Seen before and watched again: only the started mark goes.
    if (!changes) {
      if (started) await dispatch(updateLibraryEntry(mediaKey('tv', media.tmdbId), { place: null }))
      return null
    }
    return dispatch(change(media, { ...changes, place: null }))
  }

/** A film was watched to the end; null when it was completed before. */
export const markMovieWatched =
  (media: LibraryMedia): AppThunk<Promise<UndoWatched | null>> =>
  async (dispatch, getState) => {
    if (selectLibraryStatus(getState()) !== 'ready') return null
    const entry = selectLibraryEntry(getState(), mediaKey('movie', media.tmdbId))
    return entry?.status === 'completed' ? null : dispatch(change(media, { status: 'completed' }))
  }

/** What was started and where it stopped: a minute of a film, an episode and its minute. */
export interface WatchPlace {
  episode: EpisodeRef | null
  /** Whole minutes; 0 when the player doesn't tell. */
  minute: number
}

/**
 * Remembers where the video is, so another device can go on from there. Only for a title that is
 * in the library: it gets there by itself after half a minute of watching.
 */
export const savePlace =
  (key: MediaKey, { episode, minute }: WatchPlace): AppThunk =>
  async (dispatch, getState) => {
    const entry = selectLibraryEntry(getState(), key)
    if (!entry || selectLibraryStatus(getState()) !== 'ready') return
    if (!episode) {
      if (minute > 0 && minute !== entry.stoppedAt && entry.status !== 'completed') {
        await dispatch(updateLibraryEntry(key, { stoppedAt: minute }))
      }
      return
    }
    const { place } = entry
    const same = place?.season === episode.season && place.episode === episode.episode
    // A player without the time only knows the episode: it doesn't wipe out a known minute.
    if (same && (minute === 0 || minute === place.minute)) return
    await dispatch(updateLibraryEntry(key, { place: { ...episode, minute } }))
  }
