import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { BEAT_MS, LEAVE_MS } from '../../utils/friends'

const mocks = vi.hoisted(() => ({ friends: [] as unknown[], beat: vi.fn(() => Promise.resolve()) }))
vi.mock('../../hooks/useFriendships', () => ({ useFriendships: () => ({ data: mocks.friends }) }))
vi.mock('../../services/friendsService', () => ({ beat: mocks.beat }))

import PresenceBeat from './PresenceBeat'

let visibility: DocumentVisibilityState = 'visible'
const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms))

function show(state: DocumentVisibilityState) {
  visibility = state
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  vi.useFakeTimers()
  mocks.beat.mockClear()
  visibility = 'visible'
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('sends nothing for someone without friends', async () => {
  mocks.friends = []
  render(<PresenceBeat uid="me" />)
  await settle(BEAT_MS)
  expect(mocks.beat).not.toHaveBeenCalled()
})

it('repeats while on screen, says goodbye when hidden and then keeps quiet', async () => {
  mocks.friends = [{}]
  render(<PresenceBeat uid="me" />)
  await vi.dynamicImportSettled()
  await settle(BEAT_MS)
  expect(mocks.beat.mock.calls).toEqual([
    ['me', true],
    ['me', true],
  ])
  show('hidden')
  await settle(BEAT_MS * 2)
  expect(mocks.beat).toHaveBeenCalledTimes(3)
  expect(mocks.beat).toHaveBeenLastCalledWith('me', false)
})

it('writes nothing for a short look at another tab, and comes back after a long one', async () => {
  mocks.friends = [{}]
  render(<PresenceBeat uid="me" />)
  await vi.dynamicImportSettled()
  for (let i = 0; i < 5; i++) {
    show('hidden')
    await settle(1000)
    show('visible')
    await settle(1000)
  }
  expect(mocks.beat).toHaveBeenCalledTimes(1)
  show('hidden')
  await settle(LEAVE_MS)
  expect(mocks.beat).toHaveBeenLastCalledWith('me', false)
  show('visible')
  await settle()
  expect(mocks.beat).toHaveBeenLastCalledWith('me', true)
  expect(mocks.beat).toHaveBeenCalledTimes(3)
})
