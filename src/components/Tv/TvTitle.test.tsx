import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { forgetPlayers } from '../../services/playersService'
import { saveWatchSettings } from '../../storage/watchSettingsStorage'
import type { TvNow } from '../../types/tv'
import TvTitle, { type TvView } from './TvTitle'

const { reportWatched } = vi.hoisted(() => ({ reportWatched: vi.fn(() => Promise.resolve()) }))
vi.mock('../../services/tvService', () => ({ reportWatched }))

const series: TvNow = {
  mediaKey: 'tv_1396',
  title: 'Breaking Bad',
  kpId: 404900,
  episode: { season: 1, episode: 2 },
  player: 3,
  translation: null,
  minute: 0,
  sentAt: 1,
}
const season = (number: number) => ({
  season_number: number,
  name: '',
  episodes: [1, 2, 3].map((n) => ({
    id: number * 10 + n,
    season_number: number,
    episode_number: n,
    name: `Title ${number}.${n}`,
    air_date: '2009-03-08',
    runtime: 48,
    still_path: null,
  })),
})
const PLAYERS = [
  {
    type: 'Alloha',
    iframeUrl: 'https://three.test/',
    translations: [{ name: 'Studio A', iframeUrl: 'https://three.test/?voice=1' }],
  },
  { type: 'Veoveo', iframeUrl: 'https://eight.test/', translations: [] },
]

/** The page's part: views are entries of the history. */
function Page({ now }: { now: TvNow }) {
  const navigate = useNavigate()
  const view = (useLocation().state as { view: TvView } | null)?.view
  if (!view) return <p>waiting</p>
  return (
    <>
      <button onClick={() => navigate(-1)}>BACK</button>
      <TvTitle
        code="ABCD2345"
        now={now}
        view={view}
        onView={(next) => void navigate('/tv', { state: { view: next } })}
        onBack={() => void navigate(-1)}
      />
    </>
  )
}

function open(now = series) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        Response.json(
          url.includes('fbphdplay')
            ? { data: PLAYERS }
            : url.startsWith('/api/credits')
              ? { startsAt: 2760 }
              : url.includes('/movie/')
                ? { title: 'The Matrix', runtime: 48, release_date: '1999-03-31', overview: '' }
                : url.includes('append_to_response')
                  ? { 'season/1': season(1), 'season/2': season(2) }
                  : url.includes('/season/')
                    ? season(Number(/season\/(\d)/.exec(url)?.[1]))
                    : {
                        first_air_date: '2008-01-20',
                        seasons: [1, 2].map((n) => ({ season_number: n, episode_count: 3 })),
                      },
        ),
      ),
    ),
  )
  const entry = (view: TvView) => ({ pathname: '/tv', state: { view } })
  render(
    <MemoryRouter initialEntries={['/tv', entry('pick'), entry('play')]} initialIndex={2}>
      <Page now={now} />
    </MemoryRouter>,
  )
}

const frame = () => screen.findByTitle<HTMLIFrameElement>(/Breaking Bad|The Matrix/)
const back = () => fireEvent.click(screen.getByText('BACK'))
const press = (...keys: string[]) =>
  keys.forEach((key) => fireEvent.keyDown(document.activeElement!, { key: `Arrow${key}` }))
const focused = () =>
  document.activeElement === document.body ? '' : (document.activeElement?.textContent ?? '')
const playTo = async (time: number) => {
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
  const data = { event: 'timeupdate', time }
  act(
    () =>
      void window.dispatchEvent(
        new MessageEvent('message', { origin: 'https://three.test', data }),
      ),
  )
}

beforeEach(() => {
  forgetPlayers()
  reportWatched.mockClear()
  saveWatchSettings({ hideSpoilers: true })
})
afterEach(() => vi.unstubAllGlobals())

it('goes back from the video to the episode, and along the row to another one', async () => {
  open()
  expect((await frame()).src).toContain('season=1&episode=2')
  back()
  await waitFor(() => expect(focused()).toContain('S1E2'))
  // The phone has sent the second one, so the first counts as watched.
  expect(screen.getByText('Title 1.1')).toBeInTheDocument()
  expect(screen.queryByText('Title 1.3')).toBeNull()

  press('Right')
  expect(focused()).toContain('S1E3')
  press('Right')
  expect(focused()).toContain('S1E3')
  fireEvent.click(document.activeElement!)
  expect((await frame()).src).toContain('season=1&episode=3')
})

it('reaches everything with the arrows', async () => {
  open()
  await frame()
  back()
  await waitFor(() => expect(focused()).toContain('S1E2'))
  press('Up')
  expect(focused()).toBe('Season 1')
  press('Right')
  expect(focused()).toBe('Season 2')
  press('Up')
  expect(focused()).toBe('Spoilers hidden')
  press('Down', 'Right')
  fireEvent.click(document.activeElement!)
  press('Down')
  expect(focused()).toContain('S2E')
  press('Down')
  expect(focused()).toBe('Watch S1E2')
  press('Left')
  expect(document.activeElement).toHaveAccessibleName(/^Voice-over/)
  press('Left')
  expect(document.activeElement).toHaveAccessibleName('Player 8')
})

it('chooses the voice-over in a panel that Back closes', async () => {
  open()
  await frame()
  back()
  await waitFor(() => expect(focused()).toContain('S1E2'))
  fireEvent.click(screen.getByRole('button', { name: /^Voice-over/ }))
  await waitFor(() => expect(focused()).toBe('Player’s choice'))
  press('Down')
  expect(focused()).toBe('Studio A')
  fireEvent.click(document.activeElement!)
  await waitFor(() => expect(focused()).toContain('S1E2'))
  fireEvent.click(screen.getByRole('button', { name: 'Watch S1E2' }))
  expect((await frame()).src).toBe('https://three.test/?voice=1&season=1&episode=2')
})

it('after the credits Back leads to the next episode, already reported', async () => {
  open()
  await frame()
  await playTo(2765)
  back()
  await waitFor(() => expect(focused()).toBe('Watch S1E3'))
  expect(screen.getByRole('status')).toHaveTextContent('S1E2 watched')
  expect(reportWatched).toHaveBeenCalledExactlyOnceWith('ABCD2345', {
    mediaKey: 'tv_1396',
    episode: { season: 1, episode: 2 },
  })
})

it('after a film OK closes it instead of doing anything to it', async () => {
  open({ ...series, mediaKey: 'movie_603', title: 'The Matrix', episode: null })
  await frame()
  await playTo(2765)
  back()
  await waitFor(() => expect(focused()).toBe('Done'))
  fireEvent.click(document.activeElement!)
  expect(await screen.findByText('waiting')).toBeInTheDocument()
})
