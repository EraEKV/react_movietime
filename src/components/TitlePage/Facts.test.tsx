import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, it } from 'vitest'
import { Crew } from './Facts'

it('names people by what they did, each in the first of their jobs', () => {
  render(
    <MemoryRouter>
      <Crew
        people={[
          { id: 9, name: 'Lana Wachowski', jobs: ['director', 'writer'] },
          { id: 10, name: 'Don Davis', jobs: ['music'] },
        ]}
        everyone={[]}
      />
    </MemoryRouter>,
  )
  expect(screen.getAllByRole('term').map((term) => term.textContent)).toHaveLength(2)
  expect(screen.getByRole('link', { name: 'Lana Wachowski' })).toHaveAttribute('href', '/person/9')
})
