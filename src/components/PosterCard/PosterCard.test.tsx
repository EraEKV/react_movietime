import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { setNewDesign } from '../../shared/lib/design'
import PosterCard from './PosterCard'

const card = (posterUrl: string | null) => (
  <MemoryRouter>
    <PosterCard title="Dune" href="/movies/1" posterUrl={posterUrl} />
  </MemoryRouter>
)

afterEach(() => setNewDesign(false))

describe('PosterCard', () => {
  it('shows the poster', () => {
    const { container } = render(card('/p.jpg'))
    expect(container.querySelector('img')).toHaveAttribute('src', '/p.jpg')
  })

  it('swaps a poster that fails to load for the title stand-in', () => {
    const { container } = render(card('/broken.jpg'))
    fireEvent.error(container.querySelector('img') as HTMLImageElement)
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getAllByText('Dune').length).toBeGreaterThan(1)
  })

  it('shows the stand-in when there is no poster at all', () => {
    const { container } = render(card(null))
    expect(container.querySelector('img')).toBeNull()
  })

  it('names the type under the title only in the new design', () => {
    const series = (
      <MemoryRouter>
        <PosterCard
          title="Dark"
          href="/series/1"
          posterUrl={null}
          year="2017"
          meta="S2E4"
          placeholderIcon="tv"
        />
      </MemoryRouter>
    )
    const { unmount } = render(series)
    expect(screen.getByText('2017 · S2E4')).toBeInTheDocument()
    unmount()
    setNewDesign(true)
    render(series)
    expect(screen.getByText('Series, 2017 · S2E4')).toBeInTheDocument()
  })
})
