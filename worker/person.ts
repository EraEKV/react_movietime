// One person's live connections. Each signed-in person has one object (worker/live.ts) that
// holds the WebSockets of all their tabs and devices, and the objects of friends tell each other
// who came and who left. Nothing repeats and no database is written: a closed connection is
// noticed here, and the time of the last one stays in the object's own storage.

import {
  type ClientMessage,
  type LiveStatus,
  PING,
  PONG,
  type ServerMessage,
} from '../api/_lib/live.js'

export interface Socket {
  readonly readyState: number
  send(text: string): void
  close(code?: number, reason?: string): void
  serializeAttachment(value: unknown): void
  deserializeAttachment(): unknown
}

/** The part of Cloudflare's DurableObjectState used here. */
export interface PersonState {
  storage: {
    get<T>(key: string): Promise<T | undefined>
    put(key: string, value: unknown): Promise<void>
    delete(key: string): Promise<boolean>
    setAlarm(time: number): Promise<void>
  }
  getWebSockets(): Socket[]
  /** When the socket last said "ping" (answered without waking the object). */
  getWebSocketAutoResponseTimestamp(socket: Socket): Date | null
}

/** What the object of a friend can be asked. Only other objects can call these. */
export interface PersonCalls {
  status(): Promise<LiveStatus>
  /** A friend's status changed. Answers with this person's own. */
  notice(from: string, status: LiveStatus): Promise<LiveStatus>
  /** `from` is not a friend any more. */
  dropped(from: string): Promise<void>
}

export interface World {
  person(uid: string): PersonCalls
  /** The uids of someone's friends, from Firestore. */
  friendsOf(uid: string): Promise<string[]>
  now(): number
}

/** A reload or a short loss of network is not leaving. */
export const GRACE_MS = 10_000
/** How often to look for connections that died without a word (a phone in a tunnel). */
export const CHECK_MS = 120_000
/** The page says "ping" every 30 s, so this long without one means nobody is there. */
export const DEAD_MS = 90_000
/** Tabs and devices of one person; more is a mistake or an abuse. */
export const MAX_SOCKETS = 20
/** Several tabs report the same change at once: one reading is enough. */
const RELOAD_MS = 1000
const MAX_MESSAGE = 1024

const OPEN = 1
const NEVER: LiveStatus = { online: false, at: 0 }

export class Person implements PersonCalls {
  private readonly state: PersonState
  private readonly world: World
  private loadedAt = 0

  constructor(state: PersonState, world: World) {
    this.state = state
    this.world = world
  }

  private sockets = () => this.state.getWebSockets().filter((s) => s.readyState === OPEN)

  private broadcast(message: ServerMessage) {
    const text = JSON.stringify(message)
    for (const socket of this.sockets()) {
      try {
        socket.send(text)
      } catch {
        // It is closing: its own close event follows.
      }
    }
  }

  private friends = async () => (await this.state.storage.get<string[]>('friends')) ?? []

  status = async (): Promise<LiveStatus> =>
    (await this.state.storage.get<LiveStatus>('status')) ?? NEVER

  /** Reads the friendships again; the saved list stays when Firestore can't be reached. */
  private async reload(uid: string): Promise<string[]> {
    this.loadedAt = this.world.now()
    try {
      const friends = await this.world.friendsOf(uid)
      await this.state.storage.put('friends', friends)
      return friends
    } catch (error) {
      console.error('Could not read the friendships', error)
      return this.friends()
    }
  }

  /** Runs one call per friend; a friend's object that fails is simply unknown. */
  private async ask(
    uids: string[],
    call: (person: PersonCalls) => Promise<LiveStatus>,
  ): Promise<Record<string, LiveStatus>> {
    const answers = await Promise.allSettled(uids.map((uid) => call(this.world.person(uid))))
    return Object.fromEntries(
      answers.flatMap((answer, i) =>
        answer.status === 'fulfilled' ? [[uids[i] ?? '', answer.value]] : [],
      ),
    )
  }

  /** A new tab. The socket is already accepted, so nothing it does meanwhile is lost. */
  async opened(uid: string, socket: Socket): Promise<void> {
    const { storage } = this.state
    const now = this.world.now()
    socket.serializeAttachment({ openedAt: now })
    const before = await this.status()
    const status: LiveStatus = before.online
      ? before
      : { online: true, at: Math.max(now, before.at + 1) }
    await Promise.all([
      storage.put('uid', uid),
      storage.put('status', status),
      storage.delete('leftAt'),
      storage.setAlarm(now + CHECK_MS),
    ])
    const friends = await this.reload(uid)
    const people = await this.ask(friends, (person) =>
      before.online ? person.status() : person.notice(uid, status),
    )
    if (socket.readyState === OPEN) {
      socket.send(JSON.stringify({ type: 'friends', people } satisfies ServerMessage))
    }
  }

  async message(data: unknown): Promise<void> {
    if (typeof data !== 'string' || data.length > MAX_MESSAGE) return
    let message: Partial<ClientMessage> | null
    try {
      message = JSON.parse(data) as Partial<ClientMessage> | null
    } catch {
      return
    }
    if (message?.type === 'friends-changed') await this.friendsChanged()
  }

  private async friendsChanged(): Promise<void> {
    const uid = await this.state.storage.get<string>('uid')
    if (!uid || this.world.now() - this.loadedAt < RELOAD_MS) return
    const before = await this.friends()
    const after = await this.reload(uid)
    const status = await this.status()
    const added = after.filter((friend) => !before.includes(friend))
    const people = await this.ask(added, (person) => person.notice(uid, status))
    for (const [friend, theirs] of Object.entries(people)) {
      this.broadcast({ type: 'status', uid: friend, status: theirs })
    }
    for (const friend of before.filter((other) => !after.includes(other))) {
      this.broadcast({ type: 'gone', uid: friend })
      await this.world
        .person(friend)
        .dropped(uid)
        .catch(() => undefined)
    }
  }

  async notice(from: string, status: LiveStatus): Promise<LiveStatus> {
    if (this.sockets().length > 0) {
      let friends = await this.friends()
      if (!friends.includes(from)) {
        // A friend since a moment ago, or not any more: Firestore decides.
        const uid = await this.state.storage.get<string>('uid')
        if (uid) friends = await this.reload(uid)
      }
      if (friends.includes(from)) this.broadcast({ type: 'status', uid: from, status })
    }
    return this.status()
  }

  async dropped(from: string): Promise<void> {
    const friends = await this.friends()
    if (!friends.includes(from)) return
    await this.state.storage.put(
      'friends',
      friends.filter((friend) => friend !== from),
    )
    this.broadcast({ type: 'gone', uid: from })
  }

  /** A tab closed or its connection broke. */
  async closed(socket: Socket): Promise<void> {
    if (this.sockets().some((other) => other !== socket)) return
    const now = this.world.now()
    await Promise.all([
      this.state.storage.put('leftAt', now),
      this.state.storage.setAlarm(now + GRACE_MS),
    ])
  }

  /** The last time the page on the other end gave a sign of life. */
  private heardAt(socket: Socket): number {
    const { openedAt = 0 } = (socket.deserializeAttachment() ?? {}) as { openedAt?: number }
    return Math.max(openedAt, this.state.getWebSocketAutoResponseTimestamp(socket)?.getTime() ?? 0)
  }

  async alarm(): Promise<void> {
    const { storage } = this.state
    const now = this.world.now()
    let lastHeard = 0
    let alive = 0
    for (const socket of this.sockets()) {
      const heard = this.heardAt(socket)
      if (now - heard < DEAD_MS) alive++
      else {
        lastHeard = Math.max(lastHeard, heard)
        socket.close(1001, 'No answer')
      }
    }
    if (alive > 0) return storage.setAlarm(now + CHECK_MS)

    const status = await this.status()
    if (!status.online) return
    const leftAt = await storage.get<number>('leftAt')
    // The last socket closed a moment ago: wait for a reload to come back.
    if (leftAt !== undefined && now < leftAt + GRACE_MS) return storage.setAlarm(leftAt + GRACE_MS)

    // No `leftAt` and no sockets: a deploy restarted the object and nobody returned.
    const at = leftAt ?? (lastHeard || now)
    const offline: LiveStatus = { online: false, at: Math.max(at, status.at + 1) }
    await Promise.all([storage.put('status', offline), storage.delete('leftAt')])
    const uid = await storage.get<string>('uid')
    if (uid) await this.ask(await this.friends(), (person) => person.notice(uid, offline))
  }
}

export { PING, PONG }
