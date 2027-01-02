import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setNewDesign } from '../shared/lib/design'
import { isIntroDue, prepareIntro } from '../storage/introStorage'
import { store } from '../store/store'

vi.mock('./TonightPage', () => ({ default: () => <p>Home is here</p> }))
import HomePage from './HomePage'
import WelcomePage from './WelcomePage'

const open = () =>
  render(
    <Provider store={store}>
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/welcome" element={<WelcomePage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )

beforeEach(() => {
  localStorage.clear()
  setNewDesign(true)
  prepareIntro()
})
afterEach(() => setNewDesign(false))

it('greets a newcomer on Home, walks through the scenes and lets them in for good', async () => {
  const user = userEvent.setup()
  const { unmount } = open()
  expect(await screen.findByRole('heading', { name: /Watch together/ })).toBeInTheDocument()
  for (let i = 0; i < 4; i++) await user.click(screen.getByRole('button', { name: 'Next' }))
  expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Start without an account' }))
  expect(await screen.findByText('Home is here')).toBeInTheDocument()
  unmount()
  open()
  expect(await screen.findByText('Home is here')).toBeInTheDocument()
})

it('can be skipped, and goes by the arrow keys', async () => {
  open()
  await screen.findByRole('heading', { name: /Watch together/ })
  fireEvent.keyDown(window, { key: 'ArrowRight' })
  expect(screen.getByRole('heading', { name: /ticket/ })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Skip' }))
  expect(await screen.findByText('Home is here')).toBeInTheDocument()
  expect(isIntroDue()).toBe(false)
})
