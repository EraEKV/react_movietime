import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

vi.mock('./TvPage', () => ({ default: ({ base }: { base: string }) => <p>{base}</p> }))
import TvMsxPage from './TvMsxPage'

it('is the TV page with the keys that have come from the remote', () => {
  render(<TvMsxPage />)
  expect(screen.getByText('/tv-beta')).toBeInTheDocument()
  expect(screen.getByText('keys: none')).toBeInTheDocument()
  fireEvent.keyDown(window, { key: 'ArrowDown', keyCode: 40 })
  expect(screen.getByText('keys: ArrowDown 40')).toBeInTheDocument()
})
