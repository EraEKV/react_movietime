import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setExperiment } from '../storage/experimentsStorage'
import { store } from '../store/store'

const state = vi.hoisted(() => ({
  me: null as { uid: string; name: string; email: string } | null,
  peek: vi.fn(),
  coarse: false,
}))
vi.mock('../hooks/useFriends', () => ({ useMe: () => state.me }))
vi.mock('../shared/hooks/useMediaQuery', () => ({ useMediaQuery: () => state.coarse }))
vi.mock('../shared/hooks/useFetch', () => ({ useFetch: () => ({ status: 'loading', data: null }) }))
vi.mock('../components/Room/Room', () => ({ default: () => <p>Inside</p> }))
vi.mock('../services/roomService', async (original) => ({
  ...(await original<object>()),
  peekRoom: state.peek,
}))
import { RoomError } from '../services/roomService'
import RoomPage from './RoomPage'

const ID = 'a'.repeat(20)
const ROOM = {
  video: {
    mediaKey: 'movie_603',
    title: 'The Matrix',
    kpId: 301,
    episode: null,
    translation: null,
  },
  owner: 'Dana',
  people: ['Dana'],
  full: false,
}
const show = (id = ID) =>
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/room/${id}`]}>
        <Routes>
          <Route path="/room/:id" element={<RoomPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )

afterEach(() => {
  vi.unstubAllGlobals()
})
beforeEach(() => {
  sessionStorage.clear()
  setExperiment('together', true)
  state.me = { uid: 'me', name: 'Me', email: 'me@x.kz' }
  state.coarse = false
  state.peek.mockReset().mockResolvedValue(ROOM)
})

it('asks for the consent to the beta test first, then shows the ticket', async () => {
  setExperiment('together', false)
  show()
  expect(state.peek).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Turn on and continue' }))
  expect(await screen.findByText('A ticket for tonight')).toBeInTheDocument()
})

it('opens the hall by the ticket', async () => {
  // Without animations there is nothing to wait for.
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  show()
  expect(await screen.findByText('A ticket for tonight')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Use the ticket' }))
  expect(screen.getByText('Almost everyone is here')).toBeInTheDocument()
  const start = screen.getByRole('button', { name: 'Start together' })
  expect(start).toHaveFocus()
  await userEvent.click(start)
  expect(screen.getByText('Inside')).toBeInTheDocument()
})

it('gives one seat to somebody who is in the room already, in another window', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  state.peek.mockResolvedValue({ ...ROOM, owner: 'Me', people: [], inside: true })
  show()
  expect(await screen.findByText(/You are in this room already/)).toBeInTheDocument()
  expect(screen.queryByText(/invites you/)).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Use the ticket' }))
  expect(screen.getByText('Only you are here so far')).toBeInTheDocument()
  expect(screen.getByText('You')).toBeInTheDocument()
  expect(screen.getAllByText('Free')).toHaveLength(4)
})

it('comes straight back after a reload', async () => {
  sessionStorage.setItem('movietime.room.v1', ID)
  show()
  expect(await screen.findByText('Inside')).toBeInTheDocument()
})

it('needs a confirmed email', () => {
  state.me = null
  show()
  expect(screen.getByRole('link', { name: 'Confirm the email' })).toHaveAttribute(
    'href',
    `/verify-email?redirect=${encodeURIComponent(`/room/${ID}`)}`,
  )
})

it('says on a phone that a computer is needed', () => {
  state.coarse = true
  show()
  expect(screen.getByText(/only on a computer/)).toBeInTheDocument()
})

it('says why a room can’t be entered', async () => {
  state.peek.mockRejectedValueOnce(new RoomError('gone'))
  show()
  expect(await screen.findByText('This room is closed')).toBeInTheDocument()
  state.peek.mockResolvedValueOnce({ ...ROOM, full: true })
  show()
  expect(await screen.findByText('The room is full')).toBeInTheDocument()
  show('short')
  expect(screen.getAllByText('This room is closed')).toHaveLength(2)
})
