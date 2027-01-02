import { describe, expect, it } from 'vitest'
import type { RoomEntry, RoomPerson, RoomPhase, RoomView } from '../../api/_lib/room'
import { clockTime, type LineInput, roomLine } from './roomLine'

const NOW = 1_000_000
const person = (uid: string, changes: Partial<RoomPerson> = {}): RoomPerson => ({
  ...{ uid, name: uid, photoURL: null, avatar: null, status: 'ready', length: 100, voice: null },
  noVoice: false,
  ...changes,
})
const room = (phase: RoomPhase, people: RoomPerson[], skipAt: number | null = null) =>
  ({
    id: 'r',
    video: { mediaKey: 'movie_1', title: 'T', kpId: 1, episode: null, translation: 'North' },
    take: 1,
    owner: 'dana',
    people,
    play: { phase, at: 0, since: NOW, seq: 1 },
    skipAt,
    voice: false,
  }) satisfies RoomView
const entry = (fields: object) =>
  ({ id: 1, uid: 'dana', name: 'dana', ts: NOW - 1000, ...fields }) as RoomEntry
const line = (changes: Partial<LineInput>) =>
  roomLine({
    ...{ status: 'open', log: [], me: 'me', view: 'ready', now: NOW },
    ...{ refusedAt: -Infinity, chatHidden: false },
    room: room('playing', [person('dana'), person('me')]),
    ...changes,
  })

describe('roomLine', () => {
  it('says first what this person has to know or do', () => {
    expect(line({ status: 'lost' })).toEqual({ kind: 'lost' })
    expect(line({ view: 'tap' })).toEqual({ kind: 'tap' })
    expect(line({ view: 'loading' })).toEqual({ kind: 'loading' })
    expect(line({ room: room('waiting', [person('me')]) })).toEqual({ kind: 'alone' })
  })

  it('names who is waited for, and offers not to wait once it has been long', () => {
    const people = [person('dana'), person('me'), person('ivan', { status: 'loading' })]
    const waiting = { kind: 'waiting', names: ['ivan'] }
    expect(line({ room: room('waiting', people, NOW + 1) })).toEqual({ ...waiting, skip: false })
    expect(line({ room: room('waiting', people, NOW) })).toEqual({ ...waiting, skip: true })
    // With more than three people it is the owner's choice.
    const four = [...people, person('vera')]
    expect(line({ room: room('waiting', four, NOW) })).toEqual({ ...waiting, skip: false })
  })

  it('offers the way back after a seek for a while, then goes quiet', () => {
    const seek = entry({ kind: 'seek', from: 10, to: 90 })
    expect(line({ log: [seek] })).toMatchObject({ kind: 'event', back: 10 })
    expect(line({ log: [seek], now: NOW + 20_000 })).toEqual({ kind: 'watching' })
  })

  it('keeps saying who has paused while it is paused', () => {
    const paused = room('paused', [person('dana'), person('me')])
    const pause = entry({ kind: 'pause', at: 5, ts: NOW - 600_000 })
    expect(line({ room: paused, log: [pause] })).toMatchObject({ entry: { kind: 'pause' } })
  })

  it('shows a message only when the chat can’t be seen', () => {
    const text = entry({ kind: 'text', text: 'hi' })
    expect(line({ log: [text] })).toEqual({ kind: 'watching' })
    expect(line({ log: [text], chatHidden: true })).toMatchObject({ kind: 'message' })
  })

  it('warns about another version of the video', () => {
    const people = [person('dana'), person('me', { length: 130 })]
    expect(line({ room: room('playing', people) })).toEqual({
      kind: 'version',
      translation: 'North',
    })
  })
})

it('writes time like the player', () => {
  expect([0, 65, 2530, 3662].map(clockTime)).toEqual(['0:00', '1:05', '42:10', '1:01:02'])
})
