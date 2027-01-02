import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, it } from 'vitest'
import TabBar from './TabBar'

const tabs = (path: string) => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <TabBar />
    </MemoryRouter>,
  )
  return screen.getAllByRole('link').map((link) => link.getAttribute('href'))
}

it('has people instead of the profile, and one catalogue for both kinds', () => {
  expect(tabs('/series/1')).toEqual(['/', '/catalog', '/planner', '/library', '/friends'])
  expect(screen.getByRole('link', { current: 'page' })).toHaveAttribute('href', '/catalog')
})
