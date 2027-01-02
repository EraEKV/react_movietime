import { beforeEach, describe, expect, it } from 'vitest'
import {
  HOLD_MS,
  type PlayerStatus,
  type RoomClientMessage,
  type RoomEntry,
  type RoomServerMessage,
  type RoomView,
  timeAt,
  WAIT_MS,
} from '../api/_lib/room'
import type { Socket } from './person'
import { DEAD_MS, EMPTY_MS, GRACE_MS, OWNER_GRACE_MS, Room, type RoomStorage } from './room'

let now: number
let data: Map<string, unknown>
let sockets: FakeSocket[]
let alarmAt: number | null
let room: Room

class FakeSocket implements Socket {
  readyState = 1
  sent: RoomServerMessage[] = []
  attachment: unknown = null
  pingedAt: number | null = null
  uid: string
  constructor(uid: string) {
    this.uid = uid
  }
  send(text: string) {
    this.sent.push(JSON.parse(text) as RoomServerMessage)
  }
  close() {
    this.readyState = 3
  }
  serializeAttachment(value: unknown) {
    this.attachment = value
  }
  deserializeAttachment() {
    return this.attachment
  }
  /** The room as this page knows it. */
  get view(): RoomView {
    const last = this.sent.findLast((m) => m.type === 'room' || m.type === 'hello')
    if (!last) throw new Error(`${this.uid} knows no room`)
    return last.room
  }
  /** The chat as this page shows it. */
  get log(): RoomEntry[] {
    const lines = new Map<number, RoomEntry>()
    for (const message of this.sent) {
      const entries =
        message.type === 'hello' ? message.log : message.type === 'log' ? message.entries : []
      for (const entry of entries) lines.set(entry.id, entry)
    }
    return [...lines.values()]
  }
  get kinds() {
    return this.log.map((entry) => entry.kind)
  }
}

/** What a deploy or hibernation does: a new instance over the same storage. */
function restart() {
  const state: RoomStorage = {
    storage: {
      get: <T>(key: string) => Promise.resolve(structuredClone(data.get(key)) as T | undefined),
      put: (key, value) => Promise.resolve(void data.set(key, structuredClone(value))),
      delete: (key) => Promise.resolve(data.delete(key)),
      deleteAll: () => Promise.resolve(data.clear()),
      setAlarm: (time) => Promise.resolve(void (alarmAt = time)),
    },
    getWebSockets: () => sockets,
    getWebSocketAutoResponseTimestamp: (socket) => {
      const at = (socket as FakeSocket).pingedAt
      return at === null ? null : new Date(at)
    },
  }
  room = new Room(state, () => now)
}

async function join(uid: string) {
  const socket = new FakeSocket(uid)
  sockets.push(socket)
  const name = uid[0]?.toUpperCase() + uid.slice(1)
  await room.opened(uid, { name, photoURL: null, avatar: null }, socket)
  return socket
}
async function drop(socket: FakeSocket) {
  socket.close()
  await room.closed(socket)
}
const say = (socket: FakeSocket, message: RoomClientMessage) =>
  room.message(socket, JSON.stringify(message))
const report = (socket: FakeSocket, status: PlayerStatus, at = 0) =>
  say(socket, { type: 'status', take: socket.view.take, status, at, length: null })
const control = (socket: FakeSocket, type: 'play' | 'pause' | 'seek', at: number) =>
  say(socket, { type, seq: socket.view.play.seq, at })

/** Moves the clock, ringing the alarms on the way. Pages that are open keep pinging. */
async function pass(ms: number, { silent = [] as FakeSocket[] } = {}) {
  const end = now + ms
  while (alarmAt !== null && alarmAt <= end) {
    now = Math.max(now, alarmAt)
    alarmAt = null
    for (const socket of sockets) if (!silent.includes(socket)) socket.pingedAt = now
    await room.alarm()
  }
  now = end
}

const VIDEO = {
  mediaKey: 'tv_1399',
  title: 'Night Air',
  kpId: 464963,
  episode: { season: 2, episode: 3 },
  translation: 'North Studio',
}
const create = (at = 0) => room.create({ id: 'r', video: VIDEO, creator: 'dana', voice: false, at })

/** Dana's room with everybody ready and the film going. */
async function watching(...others: string[]) {
  await create()
  const pages = [await join('dana')]
  for (const uid of others) pages.push(await join(uid))
  for (const page of pages) await report(page, 'ready')
  return pages as [FakeSocket, FakeSocket, FakeSocket, FakeSocket]
}

beforeEach(() => {
  now = 1_000_000
  data = new Map()
  sockets = []
  alarmAt = null
  restart()
})

describe('starting', () => {
  it('waits until the film has begun to move for everybody', async () => {
    await create(600)
    const dana = await join('dana')
    const aidar = await join('aidar')
    await report(dana, 'ready', 600)
    expect(dana.view.play).toMatchObject({ phase: 'waiting', at: 600 })
    now += 5000
    await report(aidar, 'ready', 600)
    expect(aidar.view.play).toMatchObject({ phase: 'playing', at: 600 })
    expect(timeAt(aidar.view.play, now + 10_300)).toBe(610)
    expect(dana.kinds).toEqual(['created', 'joined', 'started'])
  })

  it('lets the ready ones start without somebody after half a minute, not before', async () => {
    await create()
    const dana = await join('dana')
    await join('aidar')
    await report(dana, 'ready')
    expect(dana.view.skipAt).toBe(now + WAIT_MS)
    await say(dana, { type: 'skip' })
    expect(dana.view.play.phase).toBe('waiting')
    now += WAIT_MS
    await say(dana, { type: 'skip' })
    expect(dana.view.play.phase).toBe('playing')
  })

  it('does not start by itself for somebody alone, but lets them', async () => {
    await create()
    const dana = await join('dana')
    await report(dana, 'ready')
    expect(dana.view.play.phase).toBe('waiting')
    // Pressing play in the player means the same as the button.
    await control(dana, 'play', 0)
    expect(dana.view.play.phase).toBe('playing')
  })

  it('does not stop the film for somebody who comes later', async () => {
    const [dana] = await watching('aidar')
    now += 60_000
    const marat = await join('marat')
    expect(marat.view.play.phase).toBe('playing')
    await report(marat, 'ready', 60)
    expect(dana.view.play.phase).toBe('playing')
  })
})

describe('controlling', () => {
  it('gives a pause, a seek and a play of one to everybody', async () => {
    const [dana, aidar] = await watching('aidar')
    now += 10_300
    await control(aidar, 'pause', 10)
    expect(dana.view.play).toMatchObject({ phase: 'paused', at: 10 })
    now += 12_000
    await control(aidar, 'play', 10)
    expect(dana.view.play).toMatchObject({ phase: 'playing', at: 10 })
    await control(dana, 'seek', 300)
    expect(aidar.view.play).toMatchObject({ phase: 'playing', at: 300 })
    // The pause and going on are one line of the chat.
    expect(dana.log.slice(-2)).toMatchObject([
      { kind: 'pause', uid: 'aidar', name: 'Aidar', at: 10, back: 12 },
      { kind: 'seek', uid: 'dana', from: 10, to: 300 },
    ])
  })

  it('drops a command made before a change its page had not seen', async () => {
    const [dana, aidar] = await watching('aidar')
    const { seq } = aidar.view.play
    await control(dana, 'seek', 300)
    await say(aidar, { type: 'pause', seq, at: 5 })
    expect(dana.view.play).toMatchObject({ phase: 'playing', at: 300 })
  })

  it('makes one line of several seeks in a row', async () => {
    const [dana] = await watching('aidar')
    for (const at of [100, 200, 300]) await control(dana, 'seek', at)
    const seeks = dana.log.filter((entry) => entry.kind === 'seek')
    expect(seeks).toMatchObject([{ from: 0, to: 300 }])
  })

  it('belongs to the owner alone once there are more than three', async () => {
    const [dana, aidar] = await watching('aidar', 'marat', 'aliya')
    await control(aidar, 'pause', 0)
    expect(aidar.view.play.phase).toBe('playing')
    await control(dana, 'pause', 0)
    expect(aidar.view.play.phase).toBe('paused')
  })

  it('refuses nonsense', async () => {
    const [dana] = await watching('aidar')
    const before = dana.view.play
    for (const at of [-1, 1e9, 'x', null]) {
      await room.message(dana, JSON.stringify({ type: 'seek', seq: before.seq, at }))
    }
    for (const text of ['nonsense', 'null', '[]', '{"type":"launch"}']) {
      await room.message(dana, text)
    }
    expect(dana.view.play).toEqual(before)
  })
})

describe('somebody’s video stops to load', () => {
  it('pauses the others where that person is, until it goes on', async () => {
    const [dana, aidar] = await watching('aidar')
    now += 30_300
    await report(aidar, 'stalled', 28)
    expect(dana.view.play).toMatchObject({ phase: 'holding', at: 28 })
    expect(dana.log.at(-1)).toMatchObject({ kind: 'hold', uid: 'aidar' })
    now += 4000
    await report(aidar, 'ready', 28)
    expect(dana.view.play).toMatchObject({ phase: 'playing', at: 28 })
  })

  it('never takes everybody far back', async () => {
    const [dana, aidar] = await watching('aidar')
    now += 600_300
    await report(aidar, 'stalled', 0)
    expect(dana.view.play).toMatchObject({ phase: 'holding', at: 585 })
  })

  it('goes on without them after twenty seconds, and leaves them alone for a while', async () => {
    const [dana, aidar] = await watching('aidar')
    now += 10_300
    await report(aidar, 'stalled', 10)
    await say(dana, { type: 'skip' })
    expect(dana.view.play.phase).toBe('holding')
    now += HOLD_MS
    await say(dana, { type: 'skip' })
    expect(dana.view.play.phase).toBe('playing')
    await report(aidar, 'ready', 10)
    await report(aidar, 'stalled', 12)
    expect(dana.view.play.phase).toBe('playing')
  })

  it('goes on when they have left', async () => {
    const [dana, aidar] = await watching('aidar')
    now += 10_300
    await report(aidar, 'stalled', 10)
    await drop(aidar)
    await pass(GRACE_MS)
    expect(dana.view.play.phase).toBe('playing')
    expect(dana.log.at(-1)).toMatchObject({ kind: 'left', name: 'Aidar' })
  })

  it('stays paused when somebody pauses meanwhile', async () => {
    const [dana, aidar] = await watching('aidar')
    await report(aidar, 'stalled', 0)
    await control(dana, 'pause', 0)
    await report(aidar, 'ready', 0)
    expect(dana.view.play.phase).toBe('paused')
  })
})

describe('coming and going', () => {
  it('a reload is not leaving, and the film goes on', async () => {
    const [dana, aidar] = await watching('aidar')
    await drop(aidar)
    await pass(GRACE_MS - 1000)
    const again = await join('aidar')
    expect(again.view.play.phase).toBe('playing')
    await pass(GRACE_MS * 3)
    expect(dana.kinds).toEqual(['created', 'joined', 'started'])
  })

  it('the second tab takes over from the first', async () => {
    const [, aidar] = await watching('aidar')
    const second = await join('aidar')
    expect(aidar.sent.at(-1)).toEqual({ type: 'closed', reason: 'elsewhere' })
    await room.closed(aidar)
    await pass(GRACE_MS * 2)
    expect(second.view.people).toHaveLength(2)
  })

  it('does not count whoever asks among the others', async () => {
    await watching('aidar')
    expect(await room.peek('marat')).toMatchObject({ people: ['Dana', 'Aidar'], inside: false })
    expect(await room.peek('aidar')).toMatchObject({ people: ['Dana'], inside: true })
  })

  it('notices a connection that died without a word', async () => {
    const [dana, aidar] = await watching('aidar')
    await pass(DEAD_MS + GRACE_MS + 60_000, { silent: [aidar] })
    expect(dana.view.people.map((person) => person.uid)).toEqual(['dana'])
  })

  it('takes no more than five', async () => {
    await watching('a', 'b', 'c', 'e')
    const sixth = await join('f')
    expect(sixth.sent).toEqual([{ type: 'refused', reason: 'full' }])
    expect(await room.peek('f')).toMatchObject({ full: true })
  })

  it('a removed person does not get back in', async () => {
    const [dana, aidar] = await watching('aidar')
    await say(aidar, { type: 'remove', uid: 'dana' })
    expect(aidar.view.people).toHaveLength(2)
    await say(dana, { type: 'remove', uid: 'aidar' })
    expect(aidar.sent.at(-1)).toEqual({ type: 'closed', reason: 'removed' })
    expect((await join('aidar')).sent).toEqual([{ type: 'refused', reason: 'removed' }])
    expect(await room.peek('aidar')).toBe('removed')
  })

  it('passes the room on when the owner is gone for a minute, and back on return', async () => {
    const [dana, aidar] = await watching('aidar', 'marat')
    await drop(dana)
    await pass(OWNER_GRACE_MS - 1000)
    expect(aidar.view.owner).toBe('dana')
    await pass(2000)
    expect(aidar.view.owner).toBe('aidar')
    await join('dana')
    expect(aidar.view.owner).toBe('dana')
  })

  it('passes the room on at once when the owner leaves on purpose', async () => {
    const [dana, aidar] = await watching('aidar')
    await say(dana, { type: 'leave' })
    expect(aidar.view).toMatchObject({ owner: 'aidar', people: [{ uid: 'aidar' }] })
  })

  it('is over for everybody when the owner closes it', async () => {
    const [dana, aidar] = await watching('aidar')
    await say(aidar, { type: 'close' })
    expect(data.size).toBeGreaterThan(0)
    await say(dana, { type: 'close' })
    expect(aidar.sent.at(-1)).toEqual({ type: 'closed', reason: 'closed' })
    expect(data.size).toBe(0)
    expect((await join('aidar')).sent).toEqual([{ type: 'refused', reason: 'gone' }])
  })

  it('waits half an hour empty with the film where it was, then is gone', async () => {
    const [dana, aidar] = await watching('aidar')
    now += 60_300
    await say(dana, { type: 'leave' })
    await say(aidar, { type: 'leave' })
    await pass(EMPTY_MS - 1000)
    const again = await join('aidar')
    expect(again.view.play).toMatchObject({ phase: 'paused', at: 60 })
    await say(again, { type: 'leave' })
    await pass(EMPTY_MS + 1000)
    expect(data.size).toBe(0)
  })

  it('survives a restart of the object', async () => {
    const [dana, aidar] = await watching('aidar')
    restart()
    await control(aidar, 'pause', 3)
    expect(dana.view.play).toMatchObject({ phase: 'paused', at: 3 })
  })
})

describe('episodes and the voice-over', () => {
  it('another episode opens for everybody from the start, and all wait again', async () => {
    const [dana, aidar] = await watching('aidar')
    now += 60_000
    const next = { season: 2, episode: 4 }
    // Only the owner chooses the voice-over.
    await say(aidar, { type: 'video', episode: next, translation: 'Other' })
    expect(dana.view).toMatchObject({
      take: 2,
      video: { episode: next, translation: 'North Studio' },
      play: { phase: 'waiting', at: 0 },
    })
    await report(dana, 'ready')
    await report(aidar, 'ready')
    expect(dana.view.play.phase).toBe('playing')
  })

  it('another voice-over goes on from the same place', async () => {
    const [dana] = await watching('aidar')
    now += 60_300
    await say(dana, { type: 'video', episode: VIDEO.episode, translation: 'Other' })
    expect(dana.view).toMatchObject({ video: { translation: 'Other' }, play: { at: 60 } })
  })

  it('going back after the end opens the episode again', async () => {
    const [dana, aidar] = await watching('aidar')
    now += 3_000_300
    await say(aidar, { type: 'ended', take: 1 })
    await control(dana, 'seek', 2900)
    expect(aidar.view).toMatchObject({ take: 2, play: { phase: 'waiting', at: 2900 } })
  })

  it('ignores what a player says about the episode before', async () => {
    const [dana, aidar] = await watching('aidar')
    await say(dana, { type: 'video', episode: { season: 2, episode: 4 }, translation: null })
    for (const page of [dana, aidar]) {
      await say(page, { type: 'status', take: 1, status: 'ready', at: 0, length: null })
      await say(page, { type: 'ended', take: 1 })
    }
    expect(dana.view.play.phase).toBe('waiting')
  })

  it('stops at the end, and one person is enough to start the next one', async () => {
    const [dana, aidar] = await watching('aidar')
    await say(aidar, { type: 'ended', take: 1 })
    await say(dana, { type: 'ended', take: 1 })
    expect(dana.view.play.phase).toBe('ended')
    expect(dana.kinds.filter((kind) => kind === 'ended')).toHaveLength(1)
    await say(aidar, { type: 'leave' })
    await say(dana, { type: 'video', episode: { season: 2, episode: 4 }, translation: null })
    await report(dana, 'ready')
    expect(dana.view.play.phase).toBe('playing')
  })
})

describe('the chat and the call', () => {
  it('gives messages to everybody, and to those who come later', async () => {
    const [dana, aidar] = await watching('aidar')
    await say(aidar, { type: 'text', text: '  hi  ' })
    await say(aidar, { type: 'text', text: '   ' })
    const line = { kind: 'text', uid: 'aidar', name: 'Aidar', text: 'hi' }
    expect(dana.log.at(-1)).toMatchObject(line)
    expect((await join('marat')).log).toContainEqual(expect.objectContaining(line))
  })

  it('stops a flood of messages', async () => {
    const [dana] = await watching('aidar')
    for (let i = 0; i < 30; i++) await say(dana, { type: 'text', text: `${i}` })
    expect(dana.kinds.filter((kind) => kind === 'text')).toHaveLength(10)
  })

  it('has a call only when the owner allows it, and passes signals to one person', async () => {
    const [dana, aidar, marat] = await watching('aidar', 'marat')
    await say(aidar, { type: 'voice', state: { muted: false } })
    await say(aidar, { type: 'signal', to: 'dana', data: 1 })
    expect(dana.view.people.every((person) => person.voice === null)).toBe(true)
    await say(aidar, { type: 'voice-allowed', on: true })
    expect(dana.view.voice).toBe(false)
    await say(dana, { type: 'voice-allowed', on: true })
    await say(aidar, { type: 'voice', state: { muted: false } })
    expect(dana.view.people.find((person) => person.uid === 'aidar')?.voice).toEqual({
      muted: false,
    })
    await say(aidar, { type: 'signal', to: 'dana', data: { sdp: 'x' } })
    expect(dana.sent.at(-1)).toEqual({ type: 'signal', from: 'aidar', data: { sdp: 'x' } })
    expect(marat.sent.some((message) => message.type === 'signal')).toBe(false)
  })

  describe('whoever runs the room', () => {
    const on = { type: 'voice', state: { muted: false } } as const
    const voiceOf = (socket: FakeSocket, uid: string) =>
      socket.view.people.find((person) => person.uid === uid)
    async function calling() {
      await create()
      const dana = await join('dana')
      const aidar = await join('aidar')
      await say(dana, { type: 'voice-allowed', on: true })
      await say(dana, on)
      await say(aidar, on)
      return { dana, aidar }
    }

    it('turns somebody’s microphone off, but only they turn it on', async () => {
      const { dana, aidar } = await calling()
      await say(aidar, { type: 'mute', uid: 'dana' })
      expect(voiceOf(aidar, 'dana')?.voice).toEqual({ muted: false })
      await say(dana, { type: 'mute', uid: 'aidar' })
      expect(voiceOf(dana, 'aidar')?.voice).toEqual({ muted: true })
      expect(aidar.sent.filter((message) => message.type === 'muted')).toHaveLength(1)
      await say(aidar, on)
      expect(voiceOf(dana, 'aidar')?.voice).toEqual({ muted: false })
    })

    it('closes the call for one person, also after they come back, and opens it again', async () => {
      const { dana, aidar } = await calling()
      await say(aidar, { type: 'voice-access', uid: 'dana', on: false })
      expect(voiceOf(aidar, 'dana')?.noVoice).toBe(false)
      await say(dana, { type: 'voice-access', uid: 'aidar', on: false })
      expect(voiceOf(dana, 'aidar')).toMatchObject({ voice: null, noVoice: true })
      await say(aidar, { type: 'leave' })
      restart()
      const again = await join('aidar')
      await say(again, on)
      expect(voiceOf(dana, 'aidar')).toMatchObject({ voice: null, noVoice: true })
      await say(again, { type: 'signal', to: 'dana', data: 1 })
      expect(dana.sent.filter((message) => message.type === 'signal')).toEqual([])
      await say(dana, { type: 'voice-access', uid: 'aidar', on: true })
      await say(again, on)
      expect(voiceOf(dana, 'aidar')?.voice).toEqual({ muted: false })
    })

    it('is never shut out of the call: the one who takes the room over gets it back', async () => {
      const { dana, aidar } = await calling()
      await say(dana, { type: 'voice-access', uid: 'aidar', on: false })
      await say(dana, { type: 'leave' })
      expect(aidar.view).toMatchObject({ owner: 'aidar' })
      expect(voiceOf(aidar, 'aidar')?.noVoice).toBe(false)
    })
  })

  it('invites again only after a minute, and only from inside', async () => {
    await watching('aidar')
    const aliya = { name: 'Aliya', photoURL: null, avatar: null }
    expect(await room.invite('marat', 'aliya', aliya)).toBe('forbidden')
    expect(await room.invite('aidar', 'aliya', aliya)).toEqual({
      title: 'Night Air',
      name: 'Aidar',
      again: false,
    })
    expect(await room.invite('dana', 'aliya', aliya)).toBe('too-many')
    now += 61_000
    expect(await room.invite('dana', 'aliya', aliya)).toMatchObject({ name: 'Dana', again: true })
  })

  it('shows who is awaited until they come, and not again after they leave', async () => {
    const [dana] = await watching('aidar')
    const card = { name: 'Aliya', photoURL: null, avatar: null }
    await room.invite('dana', 'aliya', card)
    now += 61_000
    await room.invite('aidar', 'aliya', card)
    expect(dana?.view.awaited).toEqual([{ ...card, uid: 'aliya', by: 'aidar', at: now }])
    const aliya = await join('aliya')
    expect(dana?.view.awaited).toEqual([])
    await say(aliya, { type: 'leave' })
    expect(dana?.view.awaited).toEqual([])
  })
})

describe('the time together', () => {
  it('counts from the second person, also through a reload, and starts over after being alone', async () => {
    await create()
    const dana = await join('dana')
    expect(dana.view.togetherSince).toBeNull()
    await pass(5000)
    const aidar = await join('aidar')
    const since = now
    expect(aidar.view.togetherSince).toBe(since)

    await pass(60_000)
    await drop(aidar)
    await pass(1000)
    expect((await join('aidar')).view.togetherSince).toBe(since)

    await say(sockets.at(-1) as FakeSocket, { type: 'leave' })
    expect(dana.view.togetherSince).toBeNull()
    await pass(5000)
    await join('aidar')
    expect(dana.view.togetherSince).toBe(now)
  })
})
