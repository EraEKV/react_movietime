import { TaskAbortError } from '@reduxjs/toolkit'
import { endpoints, tmdbGet } from '../shared/api/tmdb'
import i18n from '../shared/i18n'
import { episodeCode } from '../shared/lib/format'
import type { RawSeason, SeriesBase, MovieBase } from '../types/tmdb'
import type { LinkedTv, TvPlace, TvWatched } from '../types/tv'
import { progressAt } from '../utils/episodes'
import { movieToLibraryMedia, seriesToLibraryMedia } from '../utils/library'
import { parseMediaKey } from '../utils/media'
import { startAppListening } from './listenerMiddleware'
import { addToLibrary, libraryNoticeShown, selectLibraryEntry } from './librarySlice'
import type { AppThunk, RootState } from './store'
import { markEpisodeWatched, markMovieWatched, savePlace } from './watchedThunks'

/** Puts what the TV has reported into the library, with a short notice. */
export const applyTvWatched =
  ({ mediaKey, episode }: TvWatched): AppThunk =>
  async (dispatch) => {
    const media = parseMediaKey(mediaKey)
    if (!media) return

    let name: string
    let undo: unknown
    if (media.mediaType === 'movie') {
      const movie = await tmdbGet<MovieBase>(endpoints.movieSummary(media.id))
      name = movie.title
      undo = await dispatch(markMovieWatched(movieToLibraryMedia(movie)))
    } else {
      if (!episode) return
      const [series, raw] = await Promise.all([
        tmdbGet<SeriesBase>(endpoints.seriesSummary(media.id)),
        tmdbGet<RawSeason>(endpoints.season(media.id, episode.season)),
      ])
      const first = raw.episodes[0]?.episode_number ?? 1
      const progress = progressAt(series.seasons, episode, first)
      const last = !series.in_production && progress.watchedEpisodes >= series.number_of_episodes
      name = `${series.name} ${episodeCode(episode.season, episode.episode)}`
      undo = await dispatch(markEpisodeWatched(seriesToLibraryMedia(series), progress, last))
    }
    // Null: it was watched before, so nothing has changed and there is nothing to say.
    if (undo) {
      dispatch(
        libraryNoticeShown({
          tone: 'success',
          text: i18n.t('notice.watchedOnTv', { title: name }),
        }),
      )
    }
  }

/** Where the video on the TV is: another device goes on from there. */
export const applyTvPlace =
  ({ mediaKey, episode, minute }: TvPlace): AppThunk =>
  async (dispatch, getState) => {
    const media = parseMediaKey(mediaKey)
    if (!media || (media.mediaType === 'tv' && !episode)) return
    // Started on the TV and not in the library yet: now it is being watched.
    if (!selectLibraryEntry(getState(), mediaKey)) {
      const saved =
        media.mediaType === 'movie'
          ? movieToLibraryMedia(await tmdbGet<MovieBase>(endpoints.movieSummary(media.id)))
          : seriesToLibraryMedia(await tmdbGet<SeriesBase>(endpoints.seriesSummary(media.id)))
      const place = episode ? { place: { ...episode, minute } } : { stoppedAt: minute }
      return void (await dispatch(addToLibrary(saved, 'watching', place)))
    }
    await dispatch(savePlace(mediaKey, { episode, minute }))
  }

const libraryIsHere = ({ library }: RootState) =>
  library.source === 'account' && library.status === 'ready'

/**
 * The TV isn't signed in, so it can't touch the library: it leaves what was watched in its own
 * document, and the first open page of its owner picks that up.
 */
export function registerTvListeners() {
  startAppListening({
    predicate: (_action, current, previous) =>
      current.auth.status !== 'loading' &&
      (previous.auth.status === 'loading' || current.auth.user?.uid !== previous.auth.user?.uid),
    effect: async (_action, api) => {
      api.cancelActiveListeners()
      const uid = api.getState().auth.user?.uid
      if (!uid) return

      let unsubscribe: (() => void) | undefined
      /** The reports being handled: a snapshot may bring the same ones again. */
      let handled = { watched: 0, place: 0 }
      try {
        const service = await api.pause(import('../services/tvService'))

        const pickUp = async (tv: LinkedTv | null) => {
          const watched = tv?.watched && tv.watched.at !== handled.watched ? tv.watched : null
          const place = tv?.place && tv.place.at !== handled.place ? tv.place : null
          if (!tv || (!watched && !place)) return
          handled = { watched: watched?.at ?? handled.watched, place: place?.at ?? handled.place }
          try {
            // Before the library is here, a new title can't be told from a saved one.
            if (!libraryIsHere(api.getState())) {
              await api.condition((_action, state) => libraryIsHere(state))
            }
            // In this order: the place is in what came after the finished episode.
            if (watched) await api.dispatch(applyTvWatched(watched))
            if (place) await api.dispatch(applyTvPlace(place))
            await service.clearReports(tv.code, {
              ...(watched && { watched: null }),
              ...(place && { place: null }),
            })
          } catch (error) {
            if (error instanceof TaskAbortError) return
            // Still in the TV's document: the next visit tries again.
            console.warn('Could not save what was watched on the TV', error)
          }
        }
        unsubscribe = service.watchLinkedTv(uid, (tv) => void pickUp(tv), console.warn)
        await api.condition(() => false)
      } catch (error) {
        if (!(error instanceof TaskAbortError)) console.warn('Could not follow the TV', error)
      } finally {
        unsubscribe?.()
      }
    },
  })
}
