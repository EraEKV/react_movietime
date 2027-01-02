import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import type { RoomGuest } from '../../../api/_lib/room'
import Seats from './Seats'

const guest: RoomGuest = {
  ...{ uid: 'mira', name: 'Mira', photoURL: null, avatar: null },
  ...{ by: 'me', at: 0 },
}
const show = (over: Partial<RoomGuest>, now: number, onRemind = vi.fn(() => Promise.resolve())) => {
  render(
    <Seats
      people={[]}
      awaited={[{ ...guest, ...over }]}
      now={now}
      onRemind={onRemind}
      me="me"
      owner="me"
      talking={[]}
      noteOf={() => ''}
      actionsFor={null}
      onInvite={vi.fn()}
    />,
  )
  return onRemind
}

it('reminds somebody who has not come', async () => {
  const onRemind = show({}, 61_000)
  await userEvent.click(screen.getByRole('button', { name: 'Remind: Mira' }))
  expect(onRemind).toHaveBeenCalledWith('mira')
})

it('waits a minute after the ticket, and says when a reminder did not go', async () => {
  show({}, 30_000)
  expect(screen.getByRole('button', { name: 'Remind: Mira' })).toBeDisabled()
  show(
    { uid: 'timur', name: 'Timur' },
    61_000,
    vi.fn(() => Promise.reject(new Error('offline'))),
  )
  await userEvent.click(screen.getByRole('button', { name: 'Remind: Timur' }))
  expect(await screen.findByText(/not sent/)).toBeInTheDocument()
})

it('leaves reminding to whoever has invited them', () => {
  show({ by: 'dana' }, 61_000)
  expect(screen.getByText(/ticket sent/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Remind/ })).toBeNull()
})
