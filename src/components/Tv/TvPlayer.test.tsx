import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { forgetPlayers } from '../../services/playersService'
import type { TvNow } from '../../types/tv'
import TvPlayer from './TvPlayer'

const { reportWatched } = vi.hoisted(() => ({ reportWatched: vi.fn(() => Promise.resolve()) }))
vi.mock('../../services/tvService', () => ({ reportWatched }))

const now: TvNow = {
  mediaKey: 'tv_1396',
  title: 'Breaking Bad',
  kpId: 404900,
  episode: { season: 2, episode: 3 },
  player: 3,
  translation: 'Studio A',
  minute: 0,
  sentAt: 1,
}
const episodes = [1, 2, 3, 4].map((n) => ({
  id: n,
  season_number: 2,
  episode_number: n,
  name: `Episode ${n}`,
  air_date: '2009-03-08',
  runtime: 48,
}))
const players = {
  data: [
    {
      type: 'Alloha',
      iframeUrl: 'https://three.test/?id=7',
      translations: [{ name: 'Studio A', iframeUrl: 'https://three.test/?id=7&voice=1' }],
    },
  ],
}

/** The players' API, TMDB and our own credits route behind one fetch. */
function server(list: () => Promise<Response>, first = 1) {
  const answer = (url: string) => {
    if (url.includes('fbphdplay')) return list()
    if (url.startsWith('/api/credits')) return Promise.resolve(Response.json({ startsAt: 2760 }))
    const numbered = episodes.map((e) => ({ ...e, episode_number: e.episode_number + first - 1 }))
    return Promise.resolve(Response.json({ season_number: 2, name: '', episodes: numbered }))
  }
  vi.stubGlobal('fetch', vi.fn(answer))
}
const works = () => Promise.resolve(Response.json(players))

const frame = () =>
  screen.findByTitle<HTMLIFrameElement>('Breaking Bad', undefined, { timeout: 3000 })
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)))
const say = (event: string, time: number, origin = 'https://three.test') =>
  act(
    () => void window.dispatchEvent(new MessageEvent('message', { origin, data: { event, time } })),
  )

beforeEach(() => {
  forgetPlayers()
  reportWatched.mockClear()
})
afterEach(() => vi.unstubAllGlobals())

it('opens the episode, the player and the translation the phone has chosen', async () => {
  server(works)
  render(<TvPlayer code="ABCD2345" now={now} />)
  const iframe = await frame()
  expect(iframe).toHaveAttribute('src', 'https://three.test/?id=7&voice=1&season=2&episode=3')
  expect(iframe).toHaveAttribute('referrerpolicy', 'origin')
})

it('counts through the seasons when the series is numbered that way', async () => {
  server(works, 62)
  render(<TvPlayer code="ABCD2345" now={{ ...now, episode: { season: 2, episode: 63 } }} />)
  expect((await frame()).src).toContain('season=1&episode=63')
})

it('shows the page with all the players when the list does not load', async () => {
  vi.useFakeTimers()
  server(() => Promise.reject(new TypeError('Failed to fetch')))
  render(<TvPlayer code="ABCD2345" now={now} />)
  await act(() => vi.advanceTimersByTimeAsync(20_000))
  vi.useRealTimers()
  const iframe = await frame()
  expect(iframe).toHaveAttribute('src', 'https://iframe.cloud/see/404900')
  expect(iframe).toHaveAttribute('referrerpolicy', 'no-referrer')
})

it('reports each episode watched to the end, also when the player goes on by itself', async () => {
  server(works)
  render(<TvPlayer code="ABCD2345" now={now} />)
  await frame()
  await settle()
  say('timeupdate', 1500)
  say('timeupdate', 2795, 'https://somebody-else.test')
  await settle()
  expect(reportWatched).not.toHaveBeenCalled()

  say('timeupdate', 2795)
  await settle()
  expect(reportWatched).toHaveBeenCalledExactlyOnceWith('ABCD2345', {
    mediaKey: 'tv_1396',
    episode: { season: 2, episode: 3 },
  })

  say('timeupdate', 1)
  await settle()
  say('timeupdate', 2795)
  await settle()
  expect(reportWatched).toHaveBeenLastCalledWith('ABCD2345', {
    mediaKey: 'tv_1396',
    episode: { season: 2, episode: 4 },
  })
  expect((await frame()).src).toContain('episode=3')
})
