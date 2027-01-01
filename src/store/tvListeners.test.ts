import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEntry } from '../utils/library'
import type { LibraryMedia } from '../types/library'
import { guestLibraryLoaded, libraryNoticeDismissed, selectLibraryEntry } from './librarySlice'
import { store } from './store'
import { applyTvPlace, applyTvWatched } from './tvListeners'

const series = {
  id: 1396,
  name: 'Breaking Bad',
  poster_path: null,
  first_air_date: '2008-01-20',
  genres: [],
  vote_average: 8.9,
  episode_run_time: [],
  number_of_episodes: 20,
  in_production: false,
  seasons: [
    { season_number: 0, episode_count: 9 },
    { season_number: 1, episode_count: 7 },
    { season_number: 2, episode_count: 13 },
  ],
}
const entry = () => selectLibraryEntry(store.getState(), 'tv_1396')
const notice = () => store.getState().library.notice?.text
const watch = (episode: number) =>
  store.dispatch(
    applyTvWatched({ mediaKey: 'tv_1396', episode: { season: 2, episode }, at: episode }),
  )

beforeEach(() => {
  store.dispatch(guestLibraryLoaded([]))
  store.dispatch(libraryNoticeDismissed())
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        Response.json(
          url.includes('/season/')
            ? { season_number: 2, episodes: [{ episode_number: 1 }] }
            : url.includes('/movie/')
              ? { id: 603, title: 'The Matrix', genres: [], runtime: 136 }
              : series,
        ),
      ),
    ),
  )
})
afterEach(() => vi.unstubAllGlobals())

it('puts an episode watched on the TV into the library and says so', async () => {
  await watch(3)
  expect(entry()).toMatchObject({
    status: 'watching',
    progress: { season: 2, episode: 3, watchedEpisodes: 10 },
  })
  expect(notice()).toContain('Breaking Bad S2E3')
})

it('completes a series that is over with its last episode', async () => {
  await watch(13)
  expect(entry()?.status).toBe('completed')
})

it('says nothing when the episode was watched before', async () => {
  const media = { mediaType: 'tv', tmdbId: 1396, title: 'Breaking Bad' } as LibraryMedia
  const progress = { season: 2, episode: 5, watchedEpisodes: 12 }
  store.dispatch(
    guestLibraryLoaded([{ ...createEntry(media, 'watching', '2026-01-01'), progress }]),
  )
  await watch(3)
  expect(entry()?.progress).toEqual(progress)
  expect(notice()).toBeUndefined()
})

it('completes a film', async () => {
  await store.dispatch(applyTvWatched({ mediaKey: 'movie_603', episode: null, at: 1 }))
  expect(selectLibraryEntry(store.getState(), 'movie_603')?.status).toBe('completed')
})

it('remembers where the TV stopped, also for a title that was not in the library', async () => {
  const place = { mediaKey: 'tv_1396', episode: { season: 2, episode: 4 }, at: 1 } as const
  await store.dispatch(applyTvPlace({ ...place, minute: 12 }))
  expect(entry()).toMatchObject({
    status: 'watching',
    place: { season: 2, episode: 4, minute: 12 },
  })
  await store.dispatch(applyTvPlace({ ...place, minute: 20 }))
  expect(entry()?.place?.minute).toBe(20)
})
