import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import type { AppNotification } from '../../types/notifications'

const state = vi.hoisted(() => ({
  incoming: [] as { id: string; fromUid: string }[],
  accept: vi.fn(() => Promise.resolve()),
}))
vi.mock('../../hooks/useFriends', () => ({
  useFriendRequests: () => ({ incoming: state.incoming, loading: false }),
  useFriendActions: () => ({ accept: state.accept }),
}))
import NotificationCard from './NotificationCard'

const base = { id: 'n', fromName: 'Dana', createdAt: new Date().toISOString(), read: false }
const request: AppNotification = { ...base, type: 'friend', event: 'request', fromUid: 'dana' }

const markRead = vi.fn(() => Promise.resolve())
const dismiss = vi.fn(() => Promise.resolve())
const show = (item: AppNotification) =>
  render(
    <MemoryRouter>
      <ul>
        <NotificationCard
          item={item}
          run={(action) => void action}
          onOpen={vi.fn()}
          onMarkRead={markRead}
          onDismiss={dismiss}
        />
      </ul>
    </MemoryRouter>,
  )

beforeEach(() => {
  vi.clearAllMocks()
  state.incoming = [{ id: 'r', fromUid: 'dana' }]
})

it('accepts a friend right here and marks the news as read', async () => {
  show(request)
  await userEvent.click(screen.getByRole('button', { name: 'Accept' }))
  expect(state.accept).toHaveBeenCalledWith(state.incoming[0])
  expect(markRead).toHaveBeenCalled()
})

it('only leads to people when the request is not there any more', () => {
  state.incoming = []
  show(request)
  expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull()
  expect(screen.getByRole('link', { name: 'Open' })).toHaveAttribute('href', '/friends')
})

it('has the way into a room and a polite no', async () => {
  show({ ...base, type: 'room', roomId: 'abc', targetTitle: 'Dune' })
  expect(screen.getByRole('link', { name: 'Use the ticket' })).toHaveAttribute('href', '/room/abc')
  await userEvent.click(screen.getByRole('button', { name: "Can't make it" }))
  expect(dismiss).toHaveBeenCalled()
})
