import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MoodItem, MoodResult } from '../../../api/_lib/mood'
import { findUnseen, type MoodWish } from '../../services/moodService'
import { guestLibraryLoaded, selectLibraryEntries } from '../../store/librarySlice'
import { store } from '../../store/store'
import MoodResults from './MoodResults'

vi.mock('../../services/loadAuthService', () => ({
  loadAuthService: () => Promise.resolve({ currentUser: () => null }),
}))

const item = (id: number): MoodItem => ({
  mediaType: 'movie',
  id,
  title: `Film ${id}`,
  posterPath: null,
  date: '2001-01-01',
  rating: 7,
  genreIds: [],
  minutes: 90,
  why: 'Because',
})
const items = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => item(from + i))
const result = (list: MoodItem[]): MoodResult => ({
  understood: true,
  labels: [],
  type: 'movie',
  maxMinutes: null,
  yearFrom: null,
  yearTo: null,
  items: list,
})
const wish = (query: string): MoodWish => ({
  query,
  language: 'en',
  without: [],
  refine: [],
  exclude: [],
})
const titles = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
const show = () =>
  render(
    <Provider store={store}>
      <MemoryRouter>
        <MoodResults wish={wish('x')} result={result(items(1, 10))} />
      </MemoryRouter>
    </Provider>,
  )

beforeEach(() => {
  act(() => void store.dispatch(guestLibraryLoaded([])))
})

describe('MoodResults', () => {
  it('"Seen it" saves the film as watched and puts another in its place; Undo brings it back', async () => {
    show()
    expect(titles()).toHaveLength(8)
    await userEvent.click(screen.getAllByRole('button', { name: 'Seen it' })[0]!)
    expect(selectLibraryEntries(store.getState())).toMatchObject([
      { key: 'movie_1', status: 'completed', runtime: 90 },
    ])
    expect(titles()).toHaveLength(8)
    expect(titles()).not.toContain('Film 1')
    await userEvent.click(screen.getByRole('button', { name: /undo/i }))
    expect(selectLibraryEntries(store.getState())).toHaveLength(0)
    expect(titles()).toContain('Film 1')
  })

  it('"Not this one" leaves the library alone', async () => {
    show()
    await userEvent.click(screen.getAllByRole('button', { name: 'Not this one' })[0]!)
    expect(titles()).not.toContain('Film 1')
    expect(selectLibraryEntries(store.getState())).toHaveLength(0)
  })
})

describe('findUnseen', () => {
  const watch = async (count: number) => {
    act(() => void store.dispatch(guestLibraryLoaded([])))
    const view = show()
    for (let i = 0; i < count; i++) {
      await userEvent.click(screen.getAllByRole('button', { name: 'Seen it' })[0]!)
    }
    view.unmount()
    return selectLibraryEntries(store.getState())
  }

  it('asks once more, without the watched titles, when most of the answer was seen', async () => {
    const entries = await watch(7)
    const bodies: MoodWish[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init: RequestInit) => {
        bodies.push(JSON.parse(String(init.body)) as MoodWish)
        return Promise.resolve(
          Response.json(result(bodies.length === 1 ? items(1, 10) : items(9, 15))),
        )
      }),
    )
    const found = await findUnseen(wish('most seen'), entries)
    expect(bodies).toHaveLength(2)
    expect(bodies[1]?.exclude).toContain('Film 1')
    expect(found.items.map((i) => i.id)).toEqual(items(1, 15).map((i) => i.id))
    // Coming back to the page asks nothing.
    await findUnseen(wish('most seen'), entries)
    expect(bodies).toHaveLength(2)
    vi.unstubAllGlobals()
  })
})
