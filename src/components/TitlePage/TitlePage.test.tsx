import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Season } from '../../hooks/useEpisodeRatings'
import { guestLibraryLoaded, selectLibraryEntries } from '../../store/librarySlice'
import { store } from '../../store/store'
import type { LibraryEntry, LibraryMedia } from '../../types/library'
import Episodes from './Episodes'
import RecommendButton from './RecommendButton'
import SaveAction from './SaveAction'
import SectionBar from './SectionBar'

const MEDIA: LibraryMedia = {
  mediaType: 'movie',
  tmdbId: 603,
  title: 'The Matrix',
  posterPath: null,
  year: '1999',
  genreIds: [],
  tmdbRating: 8.2,
  runtime: 136,
  totalEpisodes: null,
}
const show = (ui: React.ReactNode) =>
  render(
    <Provider store={store}>
      <MemoryRouter>{ui}</MemoryRouter>
    </Provider>,
  )
const entry = () => selectLibraryEntries(store.getState())[0]

beforeEach(() => {
  localStorage.clear()
  store.dispatch(guestLibraryLoaded([]))
})

describe('saving a title', () => {
  it('saves it for later, then changes the status from a menu', async () => {
    const user = userEvent.setup()
    show(<SaveAction media={MEDIA} />)
    await user.click(screen.getByRole('button', { name: /Will watch/ }))
    expect(entry()?.status).toBe('plan')
    await user.click(screen.getByRole('button', { name: /Status in library|status/i }))
    await user.click(screen.getByRole('menuitemradio', { name: 'Completed' }))
    expect(entry()?.status).toBe('completed')
  })

  it('recommends: a new title counts as watched, and Undo takes it out again', async () => {
    const user = userEvent.setup()
    show(<RecommendButton media={MEDIA} />)
    await user.click(screen.getByRole('button', { name: 'Recommend' }))
    expect(entry()).toMatchObject({ status: 'completed', recommendedAt: expect.any(String) })
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(entry()).toBeUndefined()
  })

  it('takes the recommendation back without touching the entry', async () => {
    const user = userEvent.setup()
    show(<RecommendButton media={MEDIA} />)
    await user.click(screen.getByRole('button', { name: 'Recommend' }))
    await user.click(screen.getByRole('button', { name: 'You recommend it' }))
    expect(entry()).toMatchObject({ status: 'completed', recommendedAt: null })
  })
})

describe('episodes', () => {
  const episode = (number: number, over = {}) => ({
    id: number,
    season: 1,
    number,
    name: `Secret ${number}`,
    overview: '',
    airDate: '2020-01-01',
    runtime: 50,
    still: '/still.jpg',
    votes: 10,
    rating: 8,
    ...over,
  })
  const seasons: Season[] = [
    {
      number: 1,
      name: 'Season 1',
      episodes: [episode(1), episode(2), episode(3), episode(4, { airDate: '2999-01-01' })],
    },
  ]
  const watching = {
    status: 'watching',
    progress: { season: 1, episode: 1, watchedEpisodes: 1 },
  } as LibraryEntry

  it('hides only what has not been watched, and opens it with the switch', async () => {
    const user = userEvent.setup()
    const onPick = vi.fn()
    show(
      <Episodes seasons={seasons} entry={watching} next={episode(2)} minute={23} onPick={onPick} />,
    )
    // Watched, and the one to go on with: nothing new in them.
    expect(screen.getByText(/Secret 1/)).toBeInTheDocument()
    expect(screen.getByText(/Secret 2/)).toBeInTheDocument()
    expect(screen.getByText('Stopped at 23m')).toBeInTheDocument()
    expect(screen.queryByText(/Secret 3/)).toBeNull()
    await user.click(screen.getByRole('switch', { name: 'Spoilers' }))
    await user.click(screen.getByText(/Secret 3/))
    expect(onPick).toHaveBeenCalledWith({ season: 1, episode: 3 })
  })

  it('does not open an episode that is not out, and remembers the grid', async () => {
    const user = userEvent.setup()
    const list = (
      <Episodes seasons={seasons} entry={undefined} next={null} minute={0} onPick={vi.fn()} />
    )
    const { unmount } = show(list)
    const items = within(screen.getByRole('list', { name: 'Season 1' })).getAllByRole('button')
    expect(items[3]).toBeDisabled()
    await user.click(screen.getByRole('radio', { name: 'Grid' }))
    unmount()
    show(list)
    expect(screen.getByRole('radio', { name: 'Grid' })).toBeChecked()
  })
})

it('leads to a section without a new entry in the history', async () => {
  const scroll = vi.fn()
  Element.prototype.scrollIntoView = scroll
  const before = window.location.href
  show(
    <>
      <SectionBar
        sections={[
          { id: 'trailer', label: 'Trailer' },
          { id: 'cast', label: 'Cast' },
        ]}
        action={null}
      />
      <div id="cast" />
    </>,
  )
  expect(screen.getByRole('link', { name: 'Trailer' })).toHaveAttribute('aria-current')
  await userEvent.click(screen.getByRole('link', { name: 'Cast' }))
  expect(scroll).toHaveBeenCalled()
  expect(window.location.href).toBe(before)
})
