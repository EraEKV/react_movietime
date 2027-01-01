import { TaskAbortError } from '@reduxjs/toolkit'
import { endpoints, tmdbGet } from '../shared/api/tmdb'
import i18n from '../shared/i18n'
import { episodeCode } from '../shared/lib/format'
import type { RawSeason, SeriesBase, MovieBase } from '../types/tmdb'
import type { LinkedTv, TvWatched } from '../types/tv'
import { progressAt } from '../utils/episodes'
import { movieToLibraryMedia, seriesToLibraryMedia } from '../utils/library'
import { parseMediaKey } from '../utils/media'
import { startAppListening } from './listenerMiddleware'
import { libraryNoticeShown } from './librarySlice'
import type { AppThunk, RootState } from './store'
import { markEpisodeWatched, markMovieWatched } from './watchedThunks'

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
      /** The report being handled: a snapshot may bring the same one again. */
      let handled = 0
      try {
        const service = await api.pause(import('../services/tvService'))

        const pickUp = async (tv: LinkedTv | null) => {
          if (!tv?.watched || tv.watched.at === handled) return
          const { watched, code } = tv
          handled = watched.at
          try {
            // Before the library is here, a new title can't be told from a saved one.
            if (!libraryIsHere(api.getState())) {
              await api.condition((_action, state) => libraryIsHere(state))
            }
            await api.dispatch(applyTvWatched(watched))
            await service.clearWatched(code)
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
