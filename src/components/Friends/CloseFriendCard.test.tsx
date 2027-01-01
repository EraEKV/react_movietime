import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Closeness } from '../../types/friends'

const actions = vi.hoisted(() => ({
  askClose: vi.fn(() => Promise.resolve()),
  endClose: vi.fn(() => Promise.resolve()),
}))
vi.mock('../../hooks/useFriends', () => ({ useFriendActions: () => actions }))

import CloseFriendCard from './CloseFriendCard'

const onMessage = vi.fn()
function setup(closeness: Closeness) {
  const friend = { id: 'a_b', uid: 'b', closeness, createdAt: '' }
  render(<CloseFriendCard friend={friend} name="Dana" onMessage={onMessage} />)
  return { user: userEvent.setup(), friend }
}

beforeEach(() => {
  vi.clearAllMocks()
})

it('asks only after saying what will be open', async () => {
  const { user, friend } = setup('none')
  await user.click(screen.getByRole('button', { name: 'Become close friends' }))
  expect(actions.askClose).not.toHaveBeenCalled()
  const dialog = screen.getByRole('dialog', { name: 'Share everything with Dana?' })
  expect(dialog).toHaveTextContent('the whole library, with scores, notes and progress')
  const yes = screen.getAllByRole('button', { name: 'Become close friends' }).at(-1)
  await user.click(yes as HTMLElement)
  expect(actions.askClose).toHaveBeenCalledWith(friend)
  expect(onMessage).toHaveBeenCalledWith('Asked Dana')
})

it('lets the invited one agree (after the same dialog) or decline', async () => {
  const { user } = setup('invited')
  await user.click(screen.getByRole('button', { name: 'Decline' }))
  expect(actions.endClose).toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Agree' }))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  expect(actions.askClose).not.toHaveBeenCalled()
})

it('stops at once', async () => {
  const { user, friend } = setup('close')
  await user.click(screen.getByRole('button', { name: 'Stop being close' }))
  expect(actions.endClose).toHaveBeenCalledWith(friend)
})

it('explains a refused write', async () => {
  actions.endClose.mockRejectedValueOnce(
    Object.assign(new Error('x'), { code: 'permission-denied' }),
  )
  const { user } = setup('asked')
  await user.click(screen.getByRole('button', { name: 'Take back' }))
  expect(onMessage).toHaveBeenCalledWith(expect.stringContaining('no longer possible'), true)
})
