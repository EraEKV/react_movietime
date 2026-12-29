import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Season } from '../../hooks/useEpisodeRatings'
import EpisodeHeatmap from './EpisodeHeatmap'

let seasons: Season[] = []
vi.mock('../../hooks/useEpisodeRatings', () => ({
  useEpisodeRatings: () => ({ status: 'success', seasons, error: null, reload: () => {} }),
}))

const makeSeasons = (count: number, length: number): Season[] =>
  Array.from({ length: count }, (_, s) => ({
    number: s + 1,
    name: `Season ${s + 1}`,
    episodes: Array.from({ length }, (_, e) => ({
      id: (s + 1) * 1000 + e,
      season: s + 1,
      number: e + 1,
      name: `Episode ${e + 1}`,
      overview: '',
      airDate: '2020-01-01',
      runtime: 40,
      still: null,
      votes: 10,
      rating: 8,
    })),
  }))

/** The first heading of every row: seasons ("S1") or episodes ("E1"). */
const firstRow = () => within(screen.getByRole('table')).getAllByRole('rowheader')[0]?.textContent
const show = (seriesId = 1) =>
  render(<EpisodeHeatmap key={seriesId} seriesId={seriesId} seasonNumbers={[1]} />)

beforeEach(() => localStorage.clear())

describe('EpisodeHeatmap layout', () => {
  it('puts seasons in columns while they are short', () => {
    seasons = makeSeasons(5, 10)
    show()
    expect(firstRow()).toBe('E1')
  })

  it('puts seasons in rows when they are long', () => {
    seasons = makeSeasons(3, 24)
    show()
    expect(firstRow()).toBe('S1')
  })

  it('remembers the choice for this series only', async () => {
    seasons = makeSeasons(3, 24)
    const { unmount } = show(1)
    await userEvent.setup().click(screen.getAllByRole('radio')[0]!)
    expect(firstRow()).toBe('E1')
    unmount()
    const second = show(1)
    expect(firstRow()).toBe('E1')
    second.unmount()
    show(2)
    expect(firstRow()).toBe('S1')
  })
})
