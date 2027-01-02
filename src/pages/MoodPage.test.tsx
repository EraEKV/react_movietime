import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import ExperimentSettings from '../components/Settings/ExperimentSettings'
import { setExperiment } from '../storage/experimentsStorage'
import { rememberGuest, updateHomeShape } from '../storage/homeShapeStorage'
import { store } from '../store/store'
import MoodPage from './MoodPage'

const show = (path: string) =>
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/mood" element={<MoodPage />} />
          <Route path="/profile/settings" element={<ExperimentSettings />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )

beforeEach(() => {
  setExperiment('mood', false)
  updateHomeShape({ signedIn: true })
})

it('sends a guest to sign in and back to the same wish', () => {
  rememberGuest()
  setExperiment('mood', true)
  show('/mood?q=rainy%20romance')
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
    'href',
    `/login?redirect=${encodeURIComponent('/mood?q=rainy+romance')}`,
  )
})

it('asks for consent first and comes back to the same wish', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  show('/mood?q=rainy%20romance')
  // Nothing is sent before the person agrees.
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  expect(fetch).not.toHaveBeenCalled()

  await userEvent.click(screen.getByRole('link', { name: 'Turn on in Settings' }))
  await userEvent.click(screen.getByRole('switch', { name: /Find by mood/ }))
  await userEvent.click(screen.getByRole('link', { name: 'Try it' }))
  expect(screen.getByRole('textbox')).toHaveValue('rainy romance')
  vi.unstubAllGlobals()
})

it('can be turned off again', async () => {
  setExperiment('mood', true)
  show('/profile/settings')
  await userEvent.click(screen.getByRole('switch', { name: /Find by mood/ }))
  expect(screen.queryByRole('link', { name: 'Try it' })).not.toBeInTheDocument()
})
