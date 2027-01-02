import { render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import { authChanged } from '../../store/authSlice'
import { store } from '../../store/store'
import Tickets from './Tickets'

const USER = {
  uid: 'me',
  email: 'me@example.com',
  displayName: 'Me',
  photoURL: null,
  emailVerified: true,
  providers: ['password'],
}
const session = (id: string, status: string, season: number | null) => ({
  id,
  index: 3,
  date: '2027-01-02',
  time: '21:00',
  status,
  units: [{ title: 'Inside', season, episode: season && 4, media: null }],
})
const plan = (id: string, title: string, roles = {}) => ({
  id,
  title,
  media: id === 'film' ? null : { title, posterPath: null },
  ownerUid: 'me',
  ownerName: 'Me',
  roles,
})

vi.mock('../../hooks/usePlanner', () => ({
  useUpcoming: () => ({
    plans: { status: 'success', retry: () => {} },
    status: 'success',
    retry: () => {},
    today: '2027-01-02',
    sessions: [
      { plan: plan('old', 'Watched'), session: session('a', 'done', 1) },
      {
        plan: plan('show', 'Dark', { 'dana@x.kz': 'viewer', 'aidar@x.kz': 'editor' }),
        session: session('b', 'pending', 2),
      },
      { plan: plan('film', 'Marathon'), session: session('c', 'pending', null) },
    ],
  }),
}))

it('shows the next sessions as tickets with their number and company', () => {
  store.dispatch(authChanged(USER))
  render(
    <Provider store={store}>
      <MemoryRouter>
        <Tickets expected={0} />
      </MemoryRouter>
    </Provider>,
  )
  expect(screen.queryByText('Watched')).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Dark' })).toHaveAttribute('href', '/planner/show')
  expect(screen.getByText('2×04')).toBeInTheDocument()
  expect(screen.getByText('aidar and dana')).toBeInTheDocument()
  // A plan of several films says which one it is.
  expect(screen.getByRole('link', { name: 'Inside' })).toHaveAttribute('href', '/planner/film')
  expect(screen.getByText('M·04')).toBeInTheDocument()
  expect(screen.getByText('Just you')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /New ticket/ })).toHaveAttribute('href', '/planner/new')
})
