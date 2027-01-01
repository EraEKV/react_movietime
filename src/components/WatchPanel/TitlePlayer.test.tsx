import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Provider } from 'react-redux'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useKinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { useLinkedTv } from '../../hooks/useLinkedTv'
import { saveWatchSettings } from '../../storage/watchSettingsStorage'
import { forgetPlayers } from '../../services/playersService'
import { guestLibraryLoaded, selectLibraryEntry } from '../../store/librarySlice'
import { store } from '../../store/store'
import type { LibraryEntry, LibraryMedia } from '../../types/library'
import { createEntry } from '../../utils/library'
import WatchPanel from './WatchPanel'

const { sendToTv } = vi.hoisted(() => ({ sendToTv: vi.fn(() => Promise.resolve()) }))
vi.mock('../../services/tvService', () => ({ sendToTv }))
vi.mock('../../hooks/useLinkedTv')

const series = { mediaType: 'tv', tmdbId: 1396, title: 'Breaking Bad' } as LibraryMedia
const film = { mediaType: 'movie', tmdbId: 603, title: 'The Matrix' } as LibraryMedia
const info = {
  sizes: [
    { season_number: 1, episode_count: 2 },
    { season_number: 2, episode_count: 2 },
  ],
  over: true,
}
const season = (number: number) => ({
  season_number: number,
  name: '',
  episodes: [1, 2].map((n) => ({
    id: number * 10 + n,
    season_number: number,
    episode_number: n,
    name: `Title ${number}.${n}`,
    overview: '',
    air_date: '2009-03-08',
    runtime: 48,
    still_path: null,
    vote_count: 0,
    vote_average: 0,
  })),
})
const voices = ['Studio A', 'Studio B'].map((name, i) => ({
  name,
  iframeUrl: `https://three.test/?voice=${i}`,
}))
const PLAYERS = [
  { type: 'Collaps', iframeUrl: 'https://two.test/', translations: [] },
  { type: 'Alloha', iframeUrl: 'https://three.test/', translations: voices },
]

function Page({ media }: { media: LibraryMedia }) {
  const kp = useKinopoiskSearch(media.mediaType, media.tmdbId)
  return (
    <>
      <button onClick={() => void kp.watch()}>Open</button>
      <WatchPanel kp={kp} media={media} series={media === series ? info : undefined} />
    </>
  )
}

async function open(
  media = series,
  entry?: Partial<LibraryEntry>,
  players: unknown[] = PLAYERS,
  /** Holds the list of players back until the test lets it go. */
  hold?: (answer: (players: unknown[]) => void) => void,
) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (hold && url.includes('fbphdplay')) {
        return new Promise((resolve) => hold((data) => resolve(Response.json({ data }))))
      }
      return Promise.resolve(
        Response.json(
          url.includes('fbphdplay')
            ? { data: players }
            : url.startsWith('/api/credits')
              ? { startsAt: 2760 }
              : url.includes('/movie/')
                ? { runtime: 48 }
                : { 'season/1': season(1), 'season/2': season(2) },
        ),
      )
    }),
  )
  const saved = entry && { ...createEntry(media, 'watching', '2026-01-01T00:00:00Z'), ...entry }
  store.dispatch(guestLibraryLoaded(saved ? [saved] : []))
  render(
    <Provider store={store}>
      <Page media={media} />
    </Provider>,
  )
  fireEvent.click(screen.getByText('Open'))
  if (hold) await screen.findByRole('tablist')
  else await screen.findByRole('radiogroup', { name: 'Player' })
}

const saved = (key: 'tv_1396' | 'movie_603') => selectLibraryEntry(store.getState(), key)
const frame = (title: string) => screen.getByTitle<HTMLIFrameElement>(title)
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)))
/** Player 3 says where the video is; then the person closes fullscreen. */
async function watchTo(seconds: number, title: string) {
  await settle()
  const fullscreen = (value: Element | null) => {
    Object.defineProperty(document, 'fullscreenElement', { value, configurable: true })
    document.dispatchEvent(new Event('fullscreenchange'))
  }
  act(() => {
    const data = { event: 'timeupdate', time: seconds }
    window.dispatchEvent(new MessageEvent('message', { origin: 'https://three.test', data }))
    fullscreen(frame(title))
    fullscreen(null)
  })
  await settle()
}
const after = () => screen.queryByRole('dialog', { name: 'After watching' })

beforeEach(() => {
  forgetPlayers()
  sendToTv.mockClear()
  vi.mocked(useLinkedTv).mockReturnValue({ status: 'success', tv: null })
  localStorage.setItem('movietime.kpIds.v1', JSON.stringify({ tv_1396: 404900, movie_603: 301 }))
  saveWatchSettings({ hideSpoilers: true, rateEpisodes: true, tipClosed: false })
})
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('choosing an episode', () => {
  it('starts on the next unwatched one, in Player 3', async () => {
    await open(series, { progress: { season: 1, episode: 2, watchedEpisodes: 2 } })
    expect(screen.getByRole('tab', { name: 'Season 2' })).toHaveAttribute('aria-selected', 'true')
    press('Watch S2E1')
    expect(frame('Breaking Bad S2E1').src).toBe('https://three.test/?season=2&episode=1')
  })

  it('opens exactly what was picked, with the voice-over and the player', async () => {
    await open()
    fireEvent.click(screen.getByRole('tab', { name: 'Season 2' }))
    press(/S2E2/)
    fireEvent.click(screen.getAllByLabelText('Voice-over')[0]!)
    fireEvent.click(screen.getByRole('option', { name: 'Studio B' }))
    press('Watch S2E2')
    expect(frame('Breaking Bad S2E2').src).toBe('https://three.test/?voice=1&season=2&episode=2')
  })

  it('remembers the player on this device', async () => {
    await open()
    fireEvent.click(screen.getByRole('radio', { name: 'Player 2' }))
    expect(screen.getByText('Choose the voice-over in the player')).toBeInTheDocument()
    expect(localStorage.getItem('movietime.player.v1')).toContain('"number":2')
  })

  it('keeps the titles of unwatched episodes out of the page until asked', async () => {
    await open(series, { progress: { season: 1, episode: 1, watchedEpisodes: 1 } })
    expect(screen.getByText('Title 1.1')).toBeInTheDocument()
    expect(screen.queryByText('Title 1.2')).toBeNull()
    press(/spoilers hidden/i)
    expect(screen.getByText('Title 1.2')).toBeInTheDocument()
  })

  it('sends the choice to the TV', async () => {
    const tv = { code: 'ABCD2345', now: null, watched: null, place: null }
    vi.mocked(useLinkedTv).mockReturnValue({ status: 'success', tv })
    await open()
    press(/S1E2/)
    press(/watch on tv/i)
    await waitFor(() => expect(sendToTv).toHaveBeenCalled())
    expect(sendToTv).toHaveBeenCalledWith(
      'ABCD2345',
      expect.objectContaining({
        kpId: 404900,
        episode: { season: 1, episode: 2 },
        player: 3,
        translation: null,
      }),
    )
  })

  it('offers only the player for a film', async () => {
    await open(film)
    expect(screen.queryByRole('tablist')).toBeNull()
    press('Watch the movie')
    expect(frame('The Matrix').src).toBe('https://three.test/')
  })
})

describe('while the list of players is on its way', () => {
  it('shows the episodes, and a pressed button opens the video as soon as it comes', async () => {
    const answers: ((players: unknown[]) => void)[] = []
    await open(series, {}, PLAYERS, (answer) => answers.push(answer))
    expect(screen.queryByRole('radiogroup', { name: 'Player' })).toBeNull()
    press(/S1E2/)
    press('Watch S1E2')
    expect(screen.queryByTitle(/Breaking Bad/)).toBeNull()
    await act(async () => answers.forEach((answer) => answer(PLAYERS)))
    await settle()
    expect(frame('Breaking Bad S1E2').src).toContain('season=1&episode=2')
  })
})

describe('where it was left', () => {
  const begun = (minute: number) => ({
    progress: { season: 1, episode: 1, watchedEpisodes: 1 },
    place: { season: 2, episode: 1, minute },
  })
  const say = (event: string, time: number) =>
    act(() => {
      const data = { event, time }
      window.dispatchEvent(new MessageEvent('message', { origin: 'https://three.test', data }))
    })

  it('goes on with the episode that was begun, from the same minute', async () => {
    await open(series, begun(27))
    expect(screen.getByText(/you stopped at 27m/i)).toBeInTheDocument()
    press('Continue S2E1')
    expect(frame('Breaking Bad S2E1').src).toBe('https://three.test/?season=2&episode=1&start=1620')
  })

  it('saves the minute while it plays, without opening the video again', async () => {
    await open(series, begun(27))
    press('Continue S2E1')
    const { src } = frame('Breaking Bad S2E1')
    await settle()
    say('timeupdate', 30 * 60)
    await settle()
    expect(saved('tv_1396')?.place).toEqual({ season: 2, episode: 1, minute: 30 })
    say('pause', 31 * 60)
    await settle()
    expect(saved('tv_1396')?.place?.minute).toBe(31)
    expect(frame('Breaking Bad S2E1').src).toBe(src)
  })

  it('keeps the minute when the voice-over is changed', async () => {
    await open(series, begun(27))
    press('Continue S2E1')
    await settle()
    say('pause', 35 * 60)
    fireEvent.click(screen.getAllByLabelText('Voice-over')[0]!)
    fireEvent.click(screen.getByRole('option', { name: 'Studio B' }))
    expect(frame('Breaking Bad S2E1').src).toContain('voice=1&season=2&episode=1&start=2100')
  })

  it('forgets the place once the episode is finished, and undo brings it back', async () => {
    await open(series, begun(27))
    press('Continue S2E1')
    await watchTo(2765, 'Breaking Bad S2E1')
    expect(saved('tv_1396')?.place).toBeNull()
    fireEvent.click(within(after()!).getByRole('button', { name: /undo/i }))
    await settle()
    expect(saved('tv_1396')?.place?.episode).toBe(1)
  })

  it('opens a film where it was stopped, typed or saved', async () => {
    await open(film, { stoppedAt: 83 })
    press('Continue the movie')
    expect(frame('The Matrix').src).toBe('https://three.test/?start=4980')
  })
})

describe('the end of a video', () => {
  it('marks the episode, takes a score and goes on to the next one', async () => {
    await open()
    press('Watch S1E1')
    await watchTo(1000, 'Breaking Bad S1E1')
    expect(after()).toBeNull()
    await watchTo(2765, 'Breaking Bad S1E1')

    const window = within(after()!)
    expect(window.getByText('S1E1 watched')).toBeInTheDocument()
    expect(saved('tv_1396')?.progress).toEqual({ season: 1, episode: 1, watchedEpisodes: 1 })
    fireEvent.click(window.getByRole('button', { name: 'Next: S1E2' }))
    expect(frame('Breaking Bad S1E2').src).toContain('season=1&episode=2')
    expect(after()).toBeNull()
  })

  it('can be undone, or closed without undoing', async () => {
    await open()
    press('Watch S1E1')
    await watchTo(2765, 'Breaking Bad S1E1')
    fireEvent.click(within(after()!).getByRole('button', { name: 'Done' }))
    expect(after()).toBeNull()
    expect(saved('tv_1396')?.progress?.watchedEpisodes).toBe(1)
    press(/undo/i)
    await settle()
    expect(saved('tv_1396')).toBeUndefined()
  })

  it('completes the series with its last episode, without a next one', async () => {
    await open(series, { progress: { season: 2, episode: 1, watchedEpisodes: 3 } })
    press('Watch S2E2')
    await watchTo(2765, 'Breaking Bad S2E2')
    expect(saved('tv_1396')?.status).toBe('completed')
    expect(within(after()!).queryByRole('button', { name: /next/i })).toBeNull()
  })

  it('has no stars for episodes when that is turned off', async () => {
    saveWatchSettings({ rateEpisodes: false })
    await open()
    press('Watch S1E1')
    await watchTo(2765, 'Breaking Bad S1E1')
    expect(within(after()!).queryByRole('slider')).toBeNull()
  })

  it('completes a film and offers the stars', async () => {
    await open(film)
    press('Watch the movie')
    await watchTo(2765, 'The Matrix')
    expect(saved('movie_603')?.status).toBe('completed')
    expect(within(after()!).getByRole('slider')).toBeInTheDocument()
  })
})
