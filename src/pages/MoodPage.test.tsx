import { render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import { rememberGuest, updateHomeShape } from '../storage/homeShapeStorage'
import { store } from '../store/store'
import MoodPage from './MoodPage'

const show = (path: string) =>
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/mood" element={<MoodPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )

beforeEach(() => {
  updateHomeShape({ signedIn: true })
})

it('sends a guest to sign in and back to the same wish', () => {
  rememberGuest()
  show('/mood?q=rainy%20romance')
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
    'href',
    `/login?redirect=${encodeURIComponent('/mood?q=rainy+romance')}`,
  )
})

it('searches at once for anybody with an account', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => {})),
  )
  show('/mood?q=rainy%20romance')
  expect(await screen.findByRole('textbox')).toHaveValue('rainy romance')
  vi.unstubAllGlobals()
})
