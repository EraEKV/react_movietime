import { beforeEach, describe, expect, it } from 'vitest'
import type { LibraryMedia } from '../types/library'
import { createEntry } from '../utils/library'
import { accountLibraryLoading, guestLibraryLoaded, selectLibraryEntry } from './librarySlice'
import { store } from './store'
import { markEpisodeWatched, markMovieWatched } from './watchedThunks'

const series = { mediaType: 'tv', tmdbId: 1396, title: 'Breaking Bad' } as LibraryMedia
const film = { mediaType: 'movie', tmdbId: 603, title: 'The Matrix' } as LibraryMedia
const at = (season: number, episode: number, watchedEpisodes: number) => ({
  season,
  episode,
  watchedEpisodes,
})
const saved = (key: 'tv_1396' | 'movie_603') => selectLibraryEntry(store.getState(), key)
const day = '2026-01-01T00:00:00.000Z'

beforeEach(() => void store.dispatch(guestLibraryLoaded([])))

describe('markEpisodeWatched', () => {
  it('adds a new series as watching, and undo removes it', async () => {
    const undo = await store.dispatch(markEpisodeWatched(series, at(1, 1, 1), false))
    expect(saved('tv_1396')).toMatchObject({ status: 'watching', progress: at(1, 1, 1) })
    await undo?.()
    expect(saved('tv_1396')).toBeUndefined()
  })

  it('moves the progress on, and undo moves it back with the status', async () => {
    const entry = { ...createEntry(series, 'dropped', day), progress: at(1, 3, 3), score: 9 }
    store.dispatch(guestLibraryLoaded([entry]))
    const undo = await store.dispatch(markEpisodeWatched(series, at(1, 4, 4), false))
    expect(saved('tv_1396')).toMatchObject({ status: 'watching', progress: at(1, 4, 4), score: 9 })
    await undo?.()
    expect(saved('tv_1396')).toMatchObject({ status: 'dropped', progress: at(1, 3, 3), score: 9 })
  })

  it('changes nothing for an old episode', async () => {
    const entry = { ...createEntry(series, 'watching', day), progress: at(2, 1, 8) }
    store.dispatch(guestLibraryLoaded([entry]))
    expect(await store.dispatch(markEpisodeWatched(series, at(1, 4, 4), false))).toBeNull()
    expect(saved('tv_1396')).toEqual(entry)
  })

  it('waits for the library instead of overwriting an entry', async () => {
    store.dispatch(accountLibraryLoading())
    expect(await store.dispatch(markEpisodeWatched(series, at(1, 1, 1), false))).toBeNull()
  })
})

describe('markMovieWatched', () => {
  it('completes the film, and undo brings back where it was stopped', async () => {
    const entry = { ...createEntry(film, 'watching', day), stoppedAt: 40 }
    store.dispatch(guestLibraryLoaded([entry]))
    const undo = await store.dispatch(markMovieWatched(film))
    expect(saved('movie_603')).toMatchObject({ status: 'completed', stoppedAt: null })
    await undo?.()
    expect(saved('movie_603')).toMatchObject({
      status: 'watching',
      stoppedAt: 40,
      completedAt: null,
    })
  })

  it('leaves a film completed before alone', async () => {
    store.dispatch(guestLibraryLoaded([createEntry(film, 'completed', day)]))
    expect(await store.dispatch(markMovieWatched(film))).toBeNull()
  })
})
