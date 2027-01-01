import { render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import TitleRatings from './TitleRatings'

const show = (imdb: number | null) => {
  const ratings = { imdb, imdbVotes: imdb && 2_300_000, rottenTomatoes: null, metacritic: null }
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(Response.json(ratings))),
  )
  render(
    <TitleRatings mediaType="tv" tmdbId={1} imdbId="tt0133093" tmdbRating={8.2} tmdbVotes={10} />,
  )
}
afterEach(() => vi.unstubAllGlobals())

it('shows the IMDb mark as a link to the title', async () => {
  show(8.7)
  const link = await screen.findByRole('link', { name: 'IMDb' })
  expect(link).toHaveAttribute('href', 'https://www.imdb.com/title/tt0133093/')
  expect(link.querySelector('img')).toBeInTheDocument()
})

it('does not put the mark next to the rating of TMDB', async () => {
  show(null)
  expect(await screen.findByText('TMDB')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'IMDb' })).toBeNull()
})
