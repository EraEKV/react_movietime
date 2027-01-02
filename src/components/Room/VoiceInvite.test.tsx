import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { RoomPerson } from '../../../api/_lib/room'
import VoiceInvite from './VoiceInvite'

const person = (name: string): RoomPerson => ({
  ...{ uid: name, name, photoURL: null, avatar: null, status: 'ready', length: null },
  ...{ voice: { muted: false }, noVoice: false },
})
const onJoin = vi.fn()
const invite = (names: string[], free = true) => (
  <VoiceInvite roomId="r" people={names.map(person)} free={free} onJoin={onJoin} />
)
const buttons = () => screen.queryAllByRole('button')

beforeEach(() => {
  vi.useFakeTimers()
  sessionStorage.clear()
  onJoin.mockClear()
})
afterEach(() => vi.useRealTimers())

it('asks when somebody is in the call, and a yes joins it', () => {
  const { rerender } = render(invite([]))
  expect(buttons()).toHaveLength(0)
  rerender(invite(['Dana', 'Marat']))
  expect(screen.getByRole('status')).toHaveTextContent('Dana, Marat')
  act(() => buttons()[0]?.click())
  expect(onJoin).toHaveBeenCalledOnce()
  expect(buttons()).toHaveLength(0)
})

it('never asks again after a no, also after a reload', () => {
  const { rerender, unmount } = render(invite(['Dana']))
  act(() => buttons()[1]?.click())
  rerender(invite(['Dana', 'Marat']))
  expect(buttons()).toHaveLength(0)
  unmount()
  render(invite(['Dana']))
  expect(buttons()).toHaveLength(0)
  expect(onJoin).not.toHaveBeenCalled()
})

it('goes away without an answer, and comes back only for somebody new', () => {
  const { rerender } = render(invite(['Dana']))
  act(() => vi.advanceTimersByTime(21_000))
  expect(buttons()).toHaveLength(0)
  rerender(invite(['Dana', 'Marat']))
  expect(buttons()).toHaveLength(2)
})

it('doesn’t ask somebody who is in the call or may not join it', () => {
  render(invite(['Dana'], false))
  expect(buttons()).toHaveLength(0)
})
