import { PING, PONG } from '../../api/_lib/live'
import {
  type ClosedReason,
  MAX_TEXT,
  type RefusedReason,
  ROOM_PATH,
  ROOM_PROTOCOL,
  type RoomClientMessage,
  type RoomEntry,
  type RoomPeek,
  type RoomServerMessage,
  type RoomVideo,
  type RoomView,
} from '../../api/_lib/room'
import { loadAuthService } from './loadAuthService'

// The page's end of a room for watching together (worker/rooms.ts is the other): opening one,
// looking into it, inviting a friend, and the connection while being inside.

const token = async () => (await loadAuthService()).currentUser()?.getIdToken()

/** What the server has answered instead of doing it, e.g. `gone` or `daily-limit`. */
export class RoomError extends Error {
  readonly code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

async function ask<T>(path: string, body?: object): Promise<T> {
  const idToken = await token()
  const response = await fetch(ROOM_PATH + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      authorization: `Bearer ${idToken ?? ''}`,
      ...(body && { 'content-type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  })
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null
  if (!response.ok || !data) throw new RoomError(data?.error ?? 'failed')
  return data
}

/** Opens a room and answers with its id. */
export const createRoom = async (
  video: RoomVideo,
  options: { voice: boolean; at: number },
): Promise<string> => (await ask<{ id: string }>('', { video, ...options })).id

/** What is watched there and who is in. Rejects with `gone` or `removed`. */
export const peekRoom = (id: string) => ask<RoomPeek>(`/${id}`)

/** A notification for a friend, with the way in. */
export const inviteToRoom = (id: string, uid: string) =>
  ask<{ ok: boolean }>(`/${id}/invite`, { uid })

/** Ways for two browsers to find each other; short-lived, so they are asked for at every call. */
export const iceServers = async () => (await ask<{ iceServers: RTCIceServer[] }>('/ice')).iceServers

export interface RoomSnapshot {
  /** `lost`: was inside, the connection is coming back by itself. */
  status: 'connecting' | 'open' | 'lost' | 'refused' | 'closed'
  reason: RefusedReason | ClosedReason | null
  /** As it was last known; stays while the connection is lost. */
  room: RoomView | null
  log: readonly RoomEntry[]
  /** My messages that the room hasn't confirmed yet, the oldest first. */
  unsent: readonly string[]
}

export interface RoomDeps {
  url: () => string
  token: () => Promise<string | null | undefined>
  open: (url: string, protocols: string[]) => WebSocket
}

const PING_MS = 15_000
const PONG_MS = 8000
/** When somebody is waiting: a phone breaks a connection without telling the page. */
const QUICK_PONG_MS = 3000
const FIRST_RETRY_MS = 500
const LONGEST_RETRY_MS = 15_000
/** The clocks are compared a few times in a row; the quickest answer is the most exact one. */
const SAMPLES = 4
const SAMPLE_MS = 300
const COMPARE_MS = 5 * 60_000

type Timer = ReturnType<typeof setTimeout> | undefined

const START: RoomSnapshot = {
  ...{ status: 'connecting', reason: null, room: null, log: [], unsent: [] },
}

export class RoomClient {
  private readonly deps: RoomDeps
  private readonly listeners = new Set<() => void>()
  private snapshot = START
  private socket: WebSocket | null = null
  private wanted = false
  /** Grows with every attempt, so an older one that is still waiting gives up. */
  private attempt = 0
  private failures = 0
  private offset = 0
  private samples = new Map<number, number>()
  private best = Infinity
  private sampleId = 0
  private retry: Timer
  private ping: Timer
  private pong: Timer
  private compare: Timer
  private signals: ((from: string, data: unknown) => void) | null = null
  private mutes: (() => void) | null = null
  /** `after`: the last line known when it was written, so an older equal one doesn't count. */
  private unsent: { uid: string; text: string; after: number }[] = []

  constructor(deps: RoomDeps) {
    this.deps = deps
  }

  /** For useSyncExternalStore. */
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }
  getSnapshot = () => this.snapshot

  /** What the call listens to: messages for this person only. */
  onSignal(listener: (from: string, data: unknown) => void) {
    this.signals = listener
    return () => void (this.signals = null)
  }

  /** Whoever runs the room has turned this person's microphone off. */
  onMuted(listener: () => void) {
    this.mutes = listener
    return () => void (this.mutes = null)
  }

  /** The server's clock. */
  now = () => Date.now() + this.offset

  start() {
    this.wanted = true
    window.addEventListener('online', this.online)
    window.addEventListener('offline', this.hangUp)
    document.addEventListener('visibilitychange', this.look)
    this.connect()
  }

  stop() {
    this.wanted = false
    window.removeEventListener('online', this.online)
    window.removeEventListener('offline', this.hangUp)
    document.removeEventListener('visibilitychange', this.look)
    this.hangUp()
  }

  /** Goes out on purpose: the others see it at once. */
  leave() {
    this.send({ type: 'leave' })
    this.stop()
  }

  send = (message: RoomClientMessage) => {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message))
  }

  /**
   * A message for the chat. It is kept until it comes back in the log: a connection may be dead
   * without knowing it, and then the message goes out again over the next one.
   */
  say(uid: string, value: string) {
    const text = value.trim().slice(0, MAX_TEXT)
    if (!text) return
    this.unsent.push({ uid, text, after: this.snapshot.log.at(-1)?.id ?? 0 })
    this.show({ unsent: this.unsent.map((mine) => mine.text) })
    this.send({ type: 'text', text })
    this.check(QUICK_PONG_MS)
  }

  /** Takes the messages that have arrived off the list. */
  private confirm(entries: readonly RoomEntry[]) {
    if (this.unsent.length === 0) return this.snapshot.unsent
    for (const entry of entries) {
      if (entry.kind !== 'text') continue
      const index = this.unsent.findIndex(
        ({ uid, text, after }) => entry.uid === uid && entry.text === text && entry.id > after,
      )
      if (index !== -1) this.unsent.splice(index, 1)
    }
    return this.unsent.map((mine) => mine.text)
  }

  private show(changes: Partial<RoomSnapshot>) {
    this.snapshot = { ...this.snapshot, ...changes }
    for (const listener of this.listeners) listener()
  }

  private online = () => this.comeBack(PONG_MS)

  private comeBack(patience: number) {
    if (!this.wanted) return
    this.failures = 0
    if (this.socket) this.check(patience)
    else this.connect()
  }

  /** Back on the screen: the phone may have cut the connection meanwhile. */
  private look = () => {
    if (document.visibilityState === 'visible') this.comeBack(QUICK_PONG_MS)
  }

  private hangUp = () => {
    this.attempt++
    clearTimeout(this.retry)
    this.drop()
  }

  private drop() {
    clearTimeout(this.ping)
    clearTimeout(this.pong)
    clearTimeout(this.compare)
    const { socket } = this
    if (!socket) return
    this.socket = null
    socket.onopen = socket.onmessage = socket.onclose = null
    socket.close()
    if (this.snapshot.status === 'open') this.show({ status: 'lost' })
  }

  private connect() {
    clearTimeout(this.retry)
    if (!this.wanted || this.socket || !navigator.onLine) return
    const attempt = ++this.attempt
    void this.deps.token().then(
      (idToken) => {
        if (attempt !== this.attempt) return
        if (!idToken) return this.later()
        const socket = this.deps.open(this.deps.url(), [ROOM_PROTOCOL, idToken])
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

  private later() {
    if (!this.wanted) return
    const pause = Math.min(FIRST_RETRY_MS * 2 ** this.failures++, LONGEST_RETRY_MS)
    clearTimeout(this.retry)
    this.retry = setTimeout(() => this.connect(), pause * (0.5 + Math.random() / 2))
  }

  private check(patience = PONG_MS) {
    if (this.socket?.readyState !== WebSocket.OPEN) return
    clearTimeout(this.ping)
    clearTimeout(this.pong)
    this.socket.send(PING)
    this.pong = setTimeout(() => {
      this.drop()
      this.later()
    }, patience)
  }

  /** Asks for the server's time a few times in a row, and again in some minutes. */
  private compareClocks(left = SAMPLES) {
    clearTimeout(this.compare)
    if (left === SAMPLES) {
      this.best = Infinity
      this.samples.clear()
    }
    const id = ++this.sampleId
    this.samples.set(id, Date.now())
    this.send({ type: 'time', id })
    this.compare = setTimeout(
      () => this.compareClocks(left > 1 ? left - 1 : SAMPLES),
      left > 1 ? SAMPLE_MS : COMPARE_MS,
    )
  }

  /** Over for good: no more attempts. */
  private finish(status: 'refused' | 'closed', reason: RoomSnapshot['reason']) {
    this.stop()
    this.show({ status, reason })
  }

  private receive(data: unknown) {
    if (data === PONG) {
      clearTimeout(this.pong)
      clearTimeout(this.ping)
      this.ping = setTimeout(() => this.check(), PING_MS)
      return
    }
    let message: RoomServerMessage
    try {
      message = JSON.parse(String(data)) as RoomServerMessage
    } catch {
      return
    }
    switch (message.type) {
      case 'hello': {
        this.failures = 0
        this.offset = message.now - Date.now()
        const unsent = this.confirm(message.log)
        this.show({ status: 'open', room: message.room, log: message.log, unsent })
        for (const text of unsent) this.send({ type: 'text', text })
        return this.compareClocks()
      }
      case 'room':
        return this.show({ room: message.room })
      case 'log': {
        const log = [...this.snapshot.log]
        for (const entry of message.entries) {
          const index = log.findIndex((other) => other.id === entry.id)
          if (index === -1) log.push(entry)
          else log[index] = entry
        }
        return this.show({ log, unsent: this.confirm(message.entries) })
      }
      case 'time': {
        const asked = this.samples.get(message.id)
        if (asked === undefined) return
        const trip = Date.now() - asked
        if (trip >= this.best) return
        this.best = trip
        this.offset = message.now + trip / 2 - Date.now()
        return
      }
      case 'refused':
        return this.finish('refused', message.reason)
      case 'closed':
        return this.finish('closed', message.reason)
      case 'signal':
        return this.signals?.(message.from, message.data)
      case 'muted':
        return this.mutes?.()
    }
  }
}

export const newRoomClient = (id: string) =>
  new RoomClient({
    url: () => `${location.origin.replace(/^http/, 'ws')}${ROOM_PATH}/${id}/live`,
    token,
    open: (url, protocols) => new WebSocket(url, protocols),
  })
