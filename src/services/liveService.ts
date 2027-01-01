import {
  type ClientMessage,
  LIVE_PATH,
  LIVE_PROTOCOL,
  type LiveStatus,
  PING,
  PONG,
  type ServerMessage,
} from '../../api/_lib/live'
import { loadAuthService } from './loadAuthService'

// The page's end of the live connection (worker/person.ts is the other). One WebSocket per tab
// says "I'm here" by being open and brings the friends' status. It is an extra: when it can't
// be opened the site works as usual and just shows no status.

/** Friends' status by uid; null while unknown (no connection for a while). */
export type LivePeople = Readonly<Record<string, LiveStatus>> | null

const PING_MS = 30_000
/** No answer to a ping within this: the connection is dead, whatever the browser thinks. */
const PONG_MS = 10_000
const FIRST_RETRY_MS = 1000
const LONGEST_RETRY_MS = 5 * 60_000
/** A reconnect is usually quicker, and nothing on screen has to blink for it. */
const FORGET_MS = 20_000
/** Hidden for this long means "left": the tab would show its owner online all day. */
const AWAY_MS = 60_000
/** Our own change of friendships is on screen before the server has it. */
const FRIENDS_MS = 2500

export interface LiveDeps {
  url: () => string
  token: () => Promise<string | null | undefined>
  open: (url: string, protocols: string[]) => WebSocket
}

type Timer = ReturnType<typeof setTimeout> | undefined

export class LiveClient {
  private readonly deps: LiveDeps
  private readonly listeners = new Set<() => void>()
  private people: LivePeople = null
  private socket: WebSocket | null = null
  /** Someone is signed in and wants the connection. */
  private wanted = false
  /** Grows with every attempt, so an older one that is still waiting gives up. */
  private attempt = 0
  private failures = 0
  private retry: Timer
  private ping: Timer
  private pong: Timer
  private forget: Timer
  private away: Timer
  private friends: Timer
  private known: string | null = null

  constructor(deps: LiveDeps) {
    this.deps = deps
  }

  /** For useSyncExternalStore. */
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }
  getPeople = () => this.people

  start() {
    this.wanted = true
    document.addEventListener('visibilitychange', this.follow)
    window.addEventListener('online', this.comeBack)
    window.addEventListener('offline', this.hangUp)
    if (document.visibilityState === 'visible') this.connect()
  }

  stop() {
    this.wanted = false
    document.removeEventListener('visibilitychange', this.follow)
    window.removeEventListener('online', this.comeBack)
    window.removeEventListener('offline', this.hangUp)
    clearTimeout(this.away)
    this.hangUp()
    clearTimeout(this.forget)
    this.show(null)
  }

  /**
   * Who my friends are now, as one string; null when signed out. The server reads them itself
   * when it connects, so only a change is worth a message.
   */
  friendsAre(friends: string | null) {
    const changed = this.known !== null && friends !== null && friends !== this.known
    this.known = friends
    clearTimeout(this.friends)
    if (!changed) return
    this.friends = setTimeout(() => this.send({ type: 'friends-changed' }), FRIENDS_MS)
  }

  private show(people: LivePeople) {
    if (people === this.people) return
    this.people = people
    for (const listener of this.listeners) listener()
  }

  private send(message: ClientMessage) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message))
  }

  private follow = () => {
    clearTimeout(this.away)
    if (document.visibilityState === 'visible') this.comeBack()
    else this.away = setTimeout(this.hangUp, AWAY_MS)
  }

  /** Back on screen or online: don't sit out the pause, and check a connection that looks open. */
  private comeBack = () => {
    if (!this.wanted || document.visibilityState !== 'visible') return
    this.failures = 0
    if (this.socket) this.check()
    else this.connect()
  }

  /** Closes the connection without asking for a new one. */
  private hangUp = () => {
    this.attempt++
    clearTimeout(this.retry)
    this.drop()
  }

  private drop() {
    clearTimeout(this.ping)
    clearTimeout(this.pong)
    const socket = this.socket
    if (!socket) return
    this.socket = null
    socket.onopen = socket.onmessage = socket.onclose = null
    socket.close()
    clearTimeout(this.forget)
    this.forget = setTimeout(() => this.show(null), FORGET_MS)
  }

  private connect() {
    clearTimeout(this.retry)
    if (!this.wanted || this.socket || !navigator.onLine) return
    const attempt = ++this.attempt
    void this.deps.token().then(
      (token) => {
        if (attempt !== this.attempt) return
        if (!token) return this.later()
        const socket = this.deps.open(this.deps.url(), [LIVE_PROTOCOL, token])
        this.socket = socket
        socket.onopen = () => this.check()
        socket.onmessage = (event) => this.receive(event.data)
        socket.onclose = () => {
          this.drop()
          this.later()
        }
      },
      () => attempt === this.attempt && this.later(),
    )
  }

  /** Tries again after a pause that doubles; the random part keeps a crowd from coming at once. */
  private later() {
    if (!this.wanted) return
    const pause = Math.min(FIRST_RETRY_MS * 2 ** this.failures++, LONGEST_RETRY_MS)
    clearTimeout(this.retry)
    this.retry = setTimeout(() => this.connect(), pause * (0.5 + Math.random() / 2))
  }

  private check() {
    if (this.socket?.readyState !== WebSocket.OPEN) return
    clearTimeout(this.ping)
    clearTimeout(this.pong)
    this.socket.send(PING)
    this.pong = setTimeout(() => {
      this.drop()
      this.later()
    }, PONG_MS)
  }

  private receive(data: unknown) {
    if (data === PONG) {
      clearTimeout(this.pong)
      clearTimeout(this.ping)
      this.ping = setTimeout(() => this.check(), PING_MS)
      return
    }
    let message: ServerMessage
    try {
      message = JSON.parse(String(data)) as ServerMessage
    } catch {
      return
    }
    if (message.type === 'friends') {
      this.failures = 0
      clearTimeout(this.forget)
      // A friend's news may have overtaken this list.
      const people = { ...message.people }
      for (const [uid, known] of Object.entries(this.people ?? {})) {
        if ((people[uid]?.at ?? Infinity) < known.at) people[uid] = known
      }
      this.show(people)
    } else if (message.type === 'status') {
      // News can arrive out of order: the newer status wins.
      if ((this.people?.[message.uid]?.at ?? -1) > message.status.at) return
      this.show({ ...this.people, [message.uid]: message.status })
    } else if (message.type === 'gone') {
      const people = { ...this.people }
      delete people[message.uid]
      this.show(people)
    }
  }
}

/**
 * `vite` alone has no Worker to answer, so in development this needs `npm run dev:live` in a
 * second terminal and VITE_LIVE=true.
 */
export const LIVE_ENABLED = !import.meta.env.DEV || import.meta.env.VITE_LIVE === 'true'

export const live = new LiveClient({
  url: () => `${location.origin.replace(/^http/, 'ws')}${LIVE_PATH}`,
  token: async () => (await loadAuthService()).currentUser()?.getIdToken(),
  open: (url, protocols) => new WebSocket(url, protocols),
})
