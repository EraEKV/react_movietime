import { act, fireEvent, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useKinopoiskSearch } from '../../hooks/useKinopoiskSearch'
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
      <MemoryRouter>
        <Page />
      </MemoryRouter>
    </Provider>,
  )
  fireEvent.click(screen.getByText('Watch'))
  await pass(0)
}

/** A tap inside the player moves the page's focus to the iframe. */
const tapPlayer = () => act(() => screen.getByTitle('The Matrix').focus())

describe('WatchPanel', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.setItem('movietime.kpIds.v1', JSON.stringify({ movie_603: 301 }))
  })
  afterEach(() => {
    vi.useRealTimers()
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

  it('asks when the running time has passed, and never completes by itself', async () => {
    await openPlayer()
    tapPlayer()
    await pass(8 * 60)
    expect(screen.queryByText(/finished watching/i)).toBeNull()
    await pass(90)
    expect(screen.getByText(/finished watching/i)).toBeInTheDocument()
    expect(status()).toBe('watching')
    fireEvent.click(screen.getByRole('button', { name: /mark as watched/i }))
    await pass(0)
    expect(status()).toBe('completed')
  })
})
