import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { LinkedTv } from '../types/tv'
import TvPage from './TvPage'

type Listener = (tv: LinkedTv | null) => void
const { watchTv } = vi.hoisted(() => ({
  watchTv: vi.fn<(code: string, onData: (tv: LinkedTv | null) => void) => () => void>(
    () => () => {},
  ),
}))
vi.mock('../services/tvService', () => ({ watchTv }))

/** What the server says about the code the TV shows now. */
const server = (now: LinkedTv['now'] | 'unlinked') => {
  const [code, onData] = watchTv.mock.lastCall as [string, Listener]
  act(() => onData(now === 'unlinked' ? null : { code, now, watched: null, place: null }))
}
const film = {
  mediaKey: 'movie_603',
  title: 'The Matrix',
  kpId: 301,
  episode: null,
  player: null,
  translation: null,
  minute: 0,
} as const
const shownCode = () => screen.getByText(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/).textContent

async function open() {
  render(
    <MemoryRouter initialEntries={['/tv']}>
      <TvPage />
    </MemoryRouter>,
  )
  await vi.waitFor(() => expect(watchTv).toHaveBeenCalled())
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  watchTv.mockClear()
  vi.unstubAllGlobals()
})

it('shows a code, then waits, then the picker, and the player only after OK', async () => {
  // The list of players never answers: the remote has to work without it.
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      url.includes('fbphdplay')
        ? new Promise(() => {})
        : Promise.resolve(Response.json({ title: 'The Matrix', runtime: 136, overview: '' })),
    ),
  )
  await open()
  server('unlinked')
  expect(shownCode()?.replace('-', '')).toBe(watchTv.mock.lastCall?.[0])

  server(null)
  expect(screen.getByRole('heading', { name: 'The TV is ready' })).toBeInTheDocument()

  server({ ...film, sentAt: Date.now() })
  expect(screen.getByRole('heading', { name: 'The Matrix' })).toBeInTheDocument()
  expect(screen.queryByTitle('The Matrix')).not.toBeInTheDocument()
  const watch = screen.getByRole('button', { name: 'Watch the movie' })
  await waitFor(() => expect(watch).toHaveFocus())
  fireEvent.click(watch)
  expect(screen.queryByRole('heading', { name: 'The Matrix' })).not.toBeInTheDocument()
})

it('does not start what was sent yesterday', async () => {
  await open()
  server({ ...film, sentAt: Date.now() - 24 * 60 * 60 * 1000 })
  expect(screen.queryByTitle('The Matrix')).not.toBeInTheDocument()
})

it('takes a new code once it is unlinked', async () => {
  await open()
  server('unlinked')
  const first = shownCode()
  server(null)
  server('unlinked')
  expect(shownCode()).not.toBe(first)
  await vi.waitFor(() => expect(watchTv).toHaveBeenCalledTimes(2))
})

it('goes back by the remote of an app, where Back is only a key', async () => {
  await open()
  const back = vi.spyOn(window.history, 'back').mockImplementation(() => {})
  fireEvent.keyDown(document.body, { keyCode: 10009 })
  expect(back).toHaveBeenCalledOnce()
  back.mockRestore()
})
