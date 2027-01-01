import { aboutTitle, track } from '../services/analytics'
import type { LibraryChanges, LibraryMedia, SeriesProgress } from '../types/library'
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
    const { status, progress, stoppedAt } = before
    return () => dispatch(updateLibraryEntry(key, { status, progress, stoppedAt }))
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
    return changes && dispatch(change(media, changes))
  }

/** A film was watched to the end; null when it was completed before. */
export const markMovieWatched =
  (media: LibraryMedia): AppThunk<Promise<UndoWatched | null>> =>
  async (dispatch, getState) => {
    if (selectLibraryStatus(getState()) !== 'ready') return null
    const entry = selectLibraryEntry(getState(), mediaKey('movie', media.tmdbId))
    return entry?.status === 'completed' ? null : dispatch(change(media, { status: 'completed' }))
  }
