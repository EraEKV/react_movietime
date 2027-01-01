import { act, fireEvent, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useKinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { forgetPlayers } from '../../services/playersService'
import { guestLibraryLoaded, selectLibraryEntry } from '../../store/librarySlice'
import { store } from '../../store/store'
import type { LibraryMedia, LibraryStatus } from '../../types/library'
import { createEntry } from '../../utils/library'
import WatchPanel from './WatchPanel'

const media: LibraryMedia = {
  mediaType: 'movie',
  tmdbId: 603,
  title: 'The Matrix',
  posterPath: null,
  year: '1999',
  genreIds: [],
  tmdbRating: null,
  runtime: 10,
  totalEpisodes: null,
}

function Page() {
  const kp = useKinopoiskSearch('movie', 603)
  return (
    <>
      <button onClick={() => void kp.watch()}>Watch</button>
      <WatchPanel kp={kp} media={media} />
    </>
  )
}

const status = () => selectLibraryEntry(store.getState(), 'movie_603')?.status
const pass = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000))

async function openPlayer(saved?: LibraryStatus) {
  store.dispatch(
    guestLibraryLoaded(saved ? [createEntry(media, saved, '2026-01-01T00:00:00.000Z')] : []),
  )
  render(
    <Provider store={store}>
      <Page />
    </Provider>,
  )
  fireEvent.click(screen.getByText('Watch'))
  // Several attempts to get the list, then the page with all the players.
  for (let i = 0; i < 20 && !screen.queryByTitle('The Matrix'); i++) await pass(1)
}

/** A tap inside the player moves the page's focus to the iframe. */
const tapPlayer = () => act(() => screen.getByTitle('The Matrix').focus())

describe('WatchPanel without the list of players', () => {
  beforeEach(() => {
    forgetPlayers()
    vi.useFakeTimers()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    )
    localStorage.setItem('movietime.kpIds.v1', JSON.stringify({ movie_603: 301 }))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('does not touch the library until the video was started', async () => {
    await openPlayer()
    await pass(120)
    expect(status()).toBeUndefined()
    tapPlayer()
    await pass(20)
    expect(status()).toBeUndefined()
    await pass(15)
    expect(status()).toBe('watching')
  })

  it.each(['plan', 'dropped'] as const)('moves a %s title to watching, with undo', async (from) => {
    await openPlayer(from)
    tapPlayer()
    await pass(32)
    expect(status()).toBe('watching')
    fireEvent.click(screen.getByRole('button', { name: /undo/i }))
    await pass(60)
    expect(status()).toBe(from)
  })

  it('keeps a completed title completed', async () => {
    await openPlayer('completed')
    tapPlayer()
    await pass(60)
    expect(status()).toBe('completed')
  })

  it('opens the page with all the players, and asks nothing when the time has passed', async () => {
    await openPlayer()
    expect(screen.getByTitle('The Matrix')).toHaveAttribute('src', 'https://iframe.cloud/see/301')
    tapPlayer()
    await pass(11 * 60)
    expect(status()).toBe('watching')
    expect(screen.queryByRole('dialog', { name: /after watching/i })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /mark as watched/i }))
    await pass(0)
    expect(status()).toBe('completed')
  })
})
