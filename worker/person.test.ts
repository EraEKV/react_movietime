import { beforeEach, describe, expect, it } from 'vitest'
import type { LiveStatus, ServerMessage } from '../api/_lib/live'
import {
  CHECK_MS,
  DEAD_MS,
  GRACE_MS,
  Person,
  type PersonCalls,
  type PersonState,
  type Socket,
} from './person'

/** A small world: everyone's objects, sockets and friendships in memory, with a hand-set clock. */
let now: number
let friendships: string[][]
let readings: number
let objects: Map<string, FakeObject>

class FakeSocket implements Socket {
  readyState = 1
  sent: ServerMessage[] = []
  attachment: unknown = null
  pingedAt: number | null = null
  send(text: string) {
    this.sent.push(JSON.parse(text) as ServerMessage)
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
}

class FakeObject {
  uid: string
  data = new Map<string, unknown>()
  sockets: FakeSocket[] = []
  alarmAt: number | null = null
  person!: Person
  constructor(uid: string) {
    this.uid = uid
    this.restart()
  }
  /** What a deploy or hibernation does: a new instance over the same storage. */
  restart() {
    const state: PersonState = {
      storage: {
        get: <T>(key: string) => Promise.resolve(this.data.get(key) as T | undefined),
        put: (key, value) => Promise.resolve(void this.data.set(key, value)),
        delete: (key) => Promise.resolve(this.data.delete(key)),
        setAlarm: (time) => Promise.resolve(void (this.alarmAt = time)),
      },
      getWebSockets: () => this.sockets,
      getWebSocketAutoResponseTimestamp: (socket) => {
        const at = (socket as FakeSocket).pingedAt
        return at === null ? null : new Date(at)
      },
    }
    this.person = new Person(state, {
      now: () => now,
      person: (uid): PersonCalls => object(uid).person,
      friendsOf: (uid) => {
        readings++
        return Promise.resolve(
          friendships.filter((f) => f.includes(uid)).flatMap((f) => f.filter((u) => u !== uid)),
        )
      },
    })
  }
  async open() {
    const socket = new FakeSocket()
    this.sockets.push(socket)
    await this.person.opened(this.uid, socket)
    return socket
  }
  async close(socket: FakeSocket) {
    socket.close()
    await this.person.closed(socket)
  }
}

function object(uid: string) {
  const found = objects.get(uid) ?? new FakeObject(uid)
  objects.set(uid, found)
  return found
}

/** Moves the clock, ringing every alarm on the way. */
async function pass(ms: number) {
  const end = now + ms
  for (;;) {
    const next = [...objects.values()]
      .filter((o) => o.alarmAt !== null && o.alarmAt <= end)
      .toSorted((a, b) => (a.alarmAt ?? 0) - (b.alarmAt ?? 0))[0]
    if (!next) break
    now = Math.max(now, next.alarmAt ?? 0)
    next.alarmAt = null
    await next.person.alarm()
  }
  now = end
}

const last = (socket: FakeSocket) => socket.sent.at(-1)
const online = (at: number): LiveStatus => ({ online: true, at })
const offline = (at: number): LiveStatus => ({ online: false, at })

describe('Person', () => {
  beforeEach(() => {
    now = 1_000_000
    friendships = [['aru', 'dana']]
    readings = 0
    objects = new Map()
  })

  it('shows friends to each other as they come', async () => {
    const aru = await object('aru').open()
    expect(aru.sent).toEqual([{ type: 'friends', people: { dana: offline(0) } }])
    now += 5000
    const dana = await object('dana').open()
    expect(dana.sent).toEqual([{ type: 'friends', people: { aru: online(1_000_000) } }])
    expect(last(aru)).toEqual({ type: 'status', uid: 'dana', status: online(1_005_000) })
  })

  it('tells nothing to or about a stranger', async () => {
    const stranger = await object('mallory').open()
    const aru = await object('aru').open()
    expect(stranger.sent).toEqual([{ type: 'friends', people: {} }])
    expect(aru.sent).toHaveLength(1)
    // Even if an object passed on a stranger's status, it goes no further.
    await object('aru').person.notice('mallory', online(now))
    expect(aru.sent).toHaveLength(1)
  })

  it('goes offline once the last tab has been closed for a while', async () => {
    const aru = await object('aru').open()
    const first = await object('dana').open()
    const second = await object('dana').open()
    const before = aru.sent.length
    await object('dana').close(first)
    await pass(GRACE_MS * 2)
    expect(aru.sent).toHaveLength(before)

    const leftAt = now
    await object('dana').close(second)
    await pass(GRACE_MS)
    expect(last(aru)).toEqual({ type: 'status', uid: 'dana', status: offline(leftAt) })
  })

  it('does not blink for a reload', async () => {
    const aru = await object('aru').open()
    const before = await object('dana').open()
    const seen = aru.sent.length
    await object('dana').close(before)
    await pass(GRACE_MS / 2)
    const after = await object('dana').open()
    after.pingedAt = now
    await pass(GRACE_MS * 2)
    expect(aru.sent).toHaveLength(seen)
  })

  it('notices a connection that died without a word', async () => {
    const aru = await object('aru').open()
    const dana = await object('dana').open()
    now += 30_000
    dana.pingedAt = now
    const lastPing = now
    for (let i = 0; i < 4; i++) {
      aru.pingedAt = now
      await pass(DEAD_MS / 2)
    }
    aru.pingedAt = now
    await pass(CHECK_MS)
    expect(dana.readyState).toBe(3)
    expect(last(aru)).toEqual({ type: 'status', uid: 'dana', status: offline(lastPing) })
  })

  it('goes offline after a deploy that cut the connection, if nobody returns', async () => {
    await object('dana').open()
    object('dana').sockets = []
    object('dana').restart()
    await pass(CHECK_MS)
    expect((await object('dana').person.status()).online).toBe(false)
  })

  it('follows a friendship that begins or ends while both are here', async () => {
    friendships = []
    const aru = await object('aru').open()
    const dana = await object('dana').open()
    now += 5000
    friendships = [['aru', 'dana']]
    await object('aru').person.message('{"type":"friends-changed"}')
    expect(last(aru)).toMatchObject({ type: 'status', uid: 'dana', status: { online: true } })
    expect(last(dana)).toMatchObject({ type: 'status', uid: 'aru', status: { online: true } })

    now += 5000
    friendships = []
    await object('aru').person.message('{"type":"friends-changed"}')
    expect(last(aru)).toEqual({ type: 'gone', uid: 'dana' })
    expect(last(dana)).toEqual({ type: 'gone', uid: 'aru' })

    const count = dana.sent.length
    await object('aru').close(aru)
    await pass(GRACE_MS)
    expect(dana.sent).toHaveLength(count)
  })

  it('ignores nonsense, and many requests at once read Firestore once', async () => {
    await object('aru').open()
    now += 5000
    readings = 0
    for (const text of ['', '{', 'null', '{"type":"future"}', 'x'.repeat(5000), 7]) {
      await object('aru').person.message(text)
    }
    expect(readings).toBe(0)
    for (let i = 0; i < 5; i++) {
      await object('aru').person.message('{"type":"friends-changed"}')
    }
    expect(readings).toBe(1)
  })
})
