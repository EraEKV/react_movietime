import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { authChanged } from '../store/authSlice'
import { guestLibraryLoaded, selectLibraryEntries } from '../store/librarySlice'
import { store } from '../store/store'
import TonightPage from './TonightPage'

const movie = (id: number, title: string) => ({
  id,
  title,
  poster_path: null,
  release_date: '2024-01-01',
  vote_average: 8,
  genre_ids: [],
})
const asked: string[] = []

function Address() {
  const { pathname, search } = useLocation()
  return <output>{pathname + decodeURIComponent(search)}</output>
}

const show = () =>
  render(
    <Provider store={store}>
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<TonightPage />} />
          <Route path="*" element={null} />
        </Routes>
        <Address />
      </MemoryRouter>
    </Provider>,
  )

const front = () => screen.findByRole('heading', { level: 1 })

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  asked.length = 0
  vi.stubGlobal('fetch', (input: string) => {
    asked.push(input)
    if (/\/movie\/\d+/.test(input)) {
      const details = {
        runtime: 100,
        tagline: '',
        overview: 'One sentence. Another.',
        credits: { crew: [{ job: 'Director', name: 'Denis' }] },
      }
      return Promise.resolve(new Response(JSON.stringify(details)))
    }
    const isSeries = input.includes('/tv')
    const results = isSeries
      ? []
      : [movie(1, 'Dune'), movie(2, 'Arrival'), movie(3, 'Sicario')].slice(
          input.includes('with_runtime') ? 1 : 0,
        )
    return Promise.resolve(new Response(JSON.stringify({ results })))
  })
  store.dispatch(authChanged(null))
  store.dispatch(guestLibraryLoaded([]))
})
afterEach(() => vi.unstubAllGlobals())

it('never offers a refused title again, until the answer is taken back', async () => {
  show()
  await waitFor(async () => expect(await front()).toHaveTextContent('Dune'))
  await userEvent.click(screen.getByRole('button', { name: /Not this/ }))
  expect(await front()).toHaveTextContent('Arrival')
  expect(localStorage.getItem('movietime.refused.v1')).toContain('movie_1')
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(await front()).toHaveTextContent('Dune')
  expect(localStorage.getItem('movietime.refused.v1')).toBe('[]')
})

it('saves a title to the library and goes on', async () => {
  show()
  await waitFor(async () => expect(await front()).toHaveTextContent('Dune'))
  await userEvent.click(screen.getByRole('button', { name: /^Plan to watch/ }))
  expect(await front()).toHaveTextContent('Arrival')
  expect(selectLibraryEntries(store.getState()).map((entry) => entry.status)).toEqual(['plan'])
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
  await waitFor(async () => expect(await front()).toHaveTextContent('Dune'))
})

it('turns with the arrow keys and asks the catalogue for a length', async () => {
  show()
  await waitFor(async () => expect(await front()).toHaveTextContent('Dune'))
  await userEvent.keyboard('{ArrowLeft}')
  expect(await front()).toHaveTextContent('Sicario')
  await userEvent.click(screen.getByRole('radio', { name: 'Up to 1.5 h' }))
  await waitFor(() => expect(asked.some((url) => url.includes('with_runtime.lte=90'))).toBe(true))
  await waitFor(async () => expect(await front()).toHaveTextContent(/Arrival|Sicario/))
})

it('says who made the film, how long it is and why', async () => {
  show()
  expect(
    await screen.findByText(/^2024, Denis, 1 ?h 40 ?m.*, until \d\d:\d\d$/),
  ).toBeInTheDocument()
  expect(screen.getByText('One sentence.')).toBeInTheDocument()
})

it('sends a wish of a guest to the page that explains what is missing', async () => {
  show()
  await userEvent.type(await screen.findByRole('searchbox'), 'something cozy{Enter}')
  expect(screen.getByText('/mood?q=something+cozy')).toBeInTheDocument()
})
