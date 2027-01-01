import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { authChanged } from '../../store/authSlice'
import { store } from '../../store/store'
import MoreMenu from './MoreMenu'

const USER = {
  uid: 'u1',
  email: 'dana@example.com',
  displayName: 'Dana',
  photoURL: null,
  emailVerified: true,
  providers: ['password'],
}

async function open() {
  render(
    <Provider store={store}>
      <MemoryRouter>
        <MoreMenu />
      </MemoryRouter>
    </Provider>,
  )
  await userEvent.click(screen.getByRole('button', { name: 'More' }))
}

describe('MoreMenu', () => {
  beforeEach(() => void store.dispatch(authChanged(null)))

  it('takes a guest to About and offers the languages', async () => {
    await open()
    expect(screen.getByRole('menuitem', { name: 'About us' })).toHaveAttribute('href', '/about')
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(3)
    expect(screen.queryByRole('menuitem', { name: 'Friends' })).not.toBeInTheDocument()
  })

  it('has the sections without a tab for a signed-in user', async () => {
    store.dispatch(authChanged(USER))
    await open()
    const links = screen.getAllByRole('menuitem').map((item) => item.getAttribute('href'))
    expect(links).toEqual([
      '/mood',
      '/lists',
      '/friends',
      '/users',
      '/dashboard',
      '/profile/settings',
      '/about',
    ])
  })
})
