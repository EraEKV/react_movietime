import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it } from 'vitest'
import { setNewDesign } from '../../shared/lib/design'
import TabBar from './TabBar'

const tabs = (path: string) => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <TabBar />
    </MemoryRouter>,
  )
  return screen.getAllByRole('link').map((link) => link.getAttribute('href'))
}

afterEach(() => setNewDesign(false))

it('keeps the profile tab in the current design', () => {
  expect(tabs('/')).toEqual(['/', '/series', '/planner', '/library', '/profile'])
})

it('has people instead of the profile in the new one, and one catalogue for both kinds', () => {
  setNewDesign(true)
  expect(tabs('/series/1')).toEqual(['/', '/catalog', '/planner', '/library', '/friends'])
  expect(screen.getByRole('link', { current: 'page' })).toHaveAttribute('href', '/catalog')
})
