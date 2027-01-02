// One room for watching together. Everybody in it has a WebSocket to the same object
// (worker/rooms.ts), which decides what is played and tells everyone. Players report only changes
// (started to move, stands still), never the time every second: the object counts the time itself
// and sleeps in between. Free of Cloudflare's types, like worker/person.ts.

import {
  canControl,
  type ClosedReason,
  HOLD_MS,
  INVITE_AGAIN_MS,
  MAX_PEOPLE,
  MAX_TEXT,
  type PlayerStatus,
  readEpisode,
  readSeconds,
  readTranslation,
  type RoomCard,
  type RoomEntry,
  type RoomGuest,
  type RoomPeek,
  type RoomPhase,
  type RoomPlay,
  type RoomServerMessage,
  type RoomVideo,
  type RoomView,
  timeAt,
  type VoiceState,
  WAIT_MS,
} from '../api/_lib/room.js'
import type { PersonState, Socket } from './person.js'

export interface RoomStorage extends Omit<PersonState, 'storage'> {
  storage: PersonState['storage'] & { deleteAll(): Promise<void> }
}

/** A reload or a short loss of network is not leaving. */
export const GRACE_MS = 10_000
/** Whoever runs the room gets longer to come back before somebody else does it. */
export const OWNER_GRACE_MS = 60_000
/** An empty room waits this long for somebody to return. */
export const EMPTY_MS = 30 * 60_000
/** How often to look for connections that died without a word. */
export const CHECK_MS = 30_000
/** The page pings every 15 s, but a browser lets a hidden one do it only once a minute. */
export const DEAD_MS = 75_000
/** Everybody gets the command before its time comes, so they start at once. */
const LEAD_MS = 300
/** How far back a hold may take everybody, to where the one who stopped is. */
const MAX_BACK_S = 15
/** Skipped once, somebody with a bad network doesn't stop the others for this long. */
const PATIENCE_MS = 120_000
/** Dragging along the bar is one seek, not ten. */
const SAME_SEEK_MS = 10_000
const LOG_LENGTH = 200
const MAX_MESSAGE = 16_384
/** Messages of one person in TEXTS_MS: more is a stuck key or an abuse. */
const MAX_TEXTS = 10
const TEXTS_MS = 10_000
const MAX_INVITES = 30
const OPEN = 1

interface Member extends RoomCard {
  joinedAt: number
  status: PlayerStatus
  length: number | null
  voice: VoiceState | null
  /** The connection broke at this moment and may come back. */
  lostAt: number | null
  /** Nobody waits for this person's video until then. */
  patientUntil: number
}

interface RoomState {
  id: string
  video: RoomVideo
  take: number
  /** Opened the room; gets it back on return. */
  creator: string
  owner: string
  /** Since when the owner is away; null while they are here. */
  ownerAwaySince: number | null
  members: Record<string, Member>
  removed: string[]
  /** For whom the call is closed; kept when they leave, so coming back doesn't open it. */
  noVoice: string[]
  play: RoomPlay
  /** Since when somebody ready waits for the others, or everybody for a stalled one. */
  waitSince: number | null
  /** The film has begun at least once: from then on one person is enough to start. */
  started: boolean
  voice: boolean
  /** See RoomView. */
  togetherSince?: number | null
  emptyAt: number | null
  nextEntry: number
  /** When each person was invited last. */
  invited: Record<string, number>
  /** Those of them who haven't come yet. */
  guests?: RoomGuest[]
}

export interface NewRoom {
  id: string
  video: RoomVideo
  creator: string
  voice: boolean
  /** Seconds to start from. */
  at: number
}

type NewEntry = RoomEntry extends infer E
  ? E extends RoomEntry
    ? Omit<E, 'id' | 'ts' | 'uid' | 'name'> & { uid?: string; name?: string }
    : never
  : never

export type InviteRefusal = 'gone' | 'forbidden' | 'too-many'

export class Room {
  private readonly state: RoomStorage
  private readonly now: () => number
  private room: RoomState | null | undefined
  private log: RoomEntry[] = []
  /** Times of everybody's latest messages; forgetting them when the object sleeps is fine. */
  private readonly texts = new Map<string, number[]>()

  constructor(state: RoomStorage, now: () => number) {
    this.state = state
    this.now = now
  }

  // ---------- storage and sending ----------

  private async load(): Promise<RoomState | null> {
    if (this.room === undefined) {
      const { storage } = this.state
      this.room = (await storage.get<RoomState>('room')) ?? null
      // A room opened before this was possible.
      if (this.room) this.room.noVoice ??= []
      this.log = (await storage.get<RoomEntry[]>('log')) ?? []
    }
    return this.room
  }

  private uidOf = (socket: Socket): string =>
    ((socket.deserializeAttachment() ?? {}) as { uid?: string }).uid ?? ''

  private sockets = () => this.state.getWebSockets().filter((s) => s.readyState === OPEN)

  private send(socket: Socket, message: RoomServerMessage) {
    try {
      socket.send(JSON.stringify(message))
    } catch {
      // It is closing: its own close event follows.
    }
  }

  private broadcast(message: RoomServerMessage) {
    for (const socket of this.sockets()) this.send(socket, message)
  }

  private view(room: RoomState): RoomView {
    const people = Object.entries(room.members)
      .toSorted(([, a], [, b]) => a.joinedAt - b.joinedAt)
      .map(([uid, { name, photoURL, avatar, status, length, voice }]) => ({
        ...{ uid, name, photoURL, avatar, status, length, voice },
        noVoice: room.noVoice.includes(uid),
      }))
    const { id, video, take, owner, play, voice } = room
    return {
      ...{ id, video, take, owner, people, play, skipAt: this.skipAt(room), voice },
      togetherSince: room.togetherSince ?? null,
      awaited: (room.guests ?? []).filter(
        ({ uid }) => !room.members[uid] && !room.removed.includes(uid),
      ),
    }
  }

  /** The time together goes on through a reload and starts over once somebody was alone. */
  private countTogether(room: RoomState) {
    const together = Object.keys(room.members).length > 1
    room.togetherSince = together ? (room.togetherSince ?? this.now()) : null
  }

  /** Saves the room, tells everybody and sets the alarm for what has to happen by itself. */
  private async commit(room: RoomState) {
    this.countTogether(room)
    await this.state.storage.put('room', room)
    this.broadcast({ type: 'room', now: this.now(), room: this.view(room) })
    await this.schedule(room)
  }

  private async write(room: RoomState, entry: NewEntry): Promise<void> {
    const uid = entry.uid ?? ''
    const name = entry.name ?? room.members[uid]?.name ?? ''
    await this.save({ ...entry, id: room.nextEntry++, uid, name, ts: this.now() } as RoomEntry)
  }

  /** Adds a line, or replaces the one with the same id. */
  private async save(entry: RoomEntry) {
    const index = this.log.findIndex((other) => other.id === entry.id)
    if (index === -1) this.log = [...this.log, entry].slice(-LOG_LENGTH)
    else this.log[index] = entry
    await this.state.storage.put('log', this.log)
    this.broadcast({ type: 'log', entries: [entry] })
  }

  private lastEvent = () => this.log.findLast((entry) => entry.kind !== 'text')

  private async schedule(room: RoomState) {
    const times: number[] = []
    if (room.emptyAt !== null) times.push(room.emptyAt + EMPTY_MS)
    else times.push(this.now() + CHECK_MS)
    for (const { lostAt } of Object.values(room.members)) {
      if (lostAt !== null) times.push(lostAt + GRACE_MS)
    }
    if (room.ownerAwaySince !== null && room.emptyAt === null) {
      times.push(room.ownerAwaySince + OWNER_GRACE_MS)
    }
    await this.state.storage.setAlarm(Math.max(this.now() + 1, Math.min(...times)))
  }

  // ---------- who is in ----------

  async create({ id, video, creator, voice, at }: NewRoom): Promise<void> {
    if (await this.load()) return
    const now = this.now()
    this.room = {
      id,
      video,
      take: 1,
      creator,
      owner: creator,
      ownerAwaySince: null,
      members: {},
      removed: [],
      noVoice: [],
      play: { phase: 'waiting', at, since: now, seq: 1 },
      waitSince: null,
      started: false,
      voice,
      emptyAt: now,
      nextEntry: 1,
      invited: {},
    }
    await this.commit(this.room)
  }

  async peek(uid: string): Promise<RoomPeek | 'gone' | 'removed'> {
    const room = await this.load()
    if (!room) return 'gone'
    if (room.removed.includes(uid)) return 'removed'
    return {
      video: room.video,
      owner: room.members[room.owner]?.name ?? '',
      people: Object.entries(room.members)
        .filter(([member]) => member !== uid)
        .map(([, member]) => member.name),
      full: Object.keys(room.members).length >= MAX_PEOPLE && !room.members[uid],
      inside: Boolean(room.members[uid]),
    }
  }

  /** Whether `from` may invite `to` now; what to write in the invitation if so. */
  async invite(
    from: string,
    to: string,
    card: RoomCard,
  ): Promise<{ title: string; name: string; again: boolean } | InviteRefusal> {
    const room = await this.load()
    const member = room?.members[from]
    if (!room) return 'gone'
    if (!member || room.removed.includes(to)) return 'forbidden'
    const last = room.invited[to]
    const early = last !== undefined && this.now() - last < INVITE_AGAIN_MS
    if (early || (last === undefined && Object.keys(room.invited).length >= MAX_INVITES)) {
      return 'too-many'
    }
    room.invited[to] = this.now()
    const guest: RoomGuest = { ...card, uid: to, by: from, at: this.now() }
    const guests = room.guests ?? []
    const again = guests.some(({ uid }) => uid === to)
    room.guests = again
      ? guests.map((other) => (other.uid === to ? guest : other))
      : [...guests, guest]
    await this.commit(room)
    return { title: room.video.title, name: member.name, again }
  }

  /** A new connection. The socket is accepted already, so a refusal can be told. */
  async opened(uid: string, card: RoomCard, socket: Socket): Promise<void> {
    const now = this.now()
    socket.serializeAttachment({ uid, openedAt: now })
    const room = await this.load()
    const known = room?.members[uid]
    const refused = !room
      ? 'gone'
      : room.removed.includes(uid)
        ? 'removed'
        : !known && Object.keys(room.members).length >= MAX_PEOPLE
          ? 'full'
          : null
    if (!room || refused) {
      socket.serializeAttachment(null)
      this.send(socket, { type: 'refused', reason: refused ?? 'gone' })
      socket.close(4000, 'Refused')
      return
    }

    for (const other of this.sockets()) {
      if (other !== socket && this.uidOf(other) === uid) this.dismiss(other, 'elsewhere')
    }
    // The player of a page that comes back starts over, whatever it did before.
    const fresh = { status: 'loading' as const, length: null, voice: null, lostAt: null }
    room.members[uid] = known
      ? { ...known, ...card, ...fresh }
      : { ...card, ...fresh, joinedAt: now, patientUntil: 0 }
    room.emptyAt = null
    // The ticket is used: leaving later doesn't make them awaited again.
    room.guests = room.guests?.filter((guest) => guest.uid !== uid)
    // Whoever has just come gets the whole time to load.
    if (room.play.phase === 'waiting' && room.waitSince !== null) room.waitSince = now
    if (!known) {
      const first = this.log.length === 0 && uid === room.creator
      await this.write(room, { kind: first ? 'created' : 'joined', uid })
    }
    if (uid === room.owner) room.ownerAwaySince = null
    else if (uid === room.creator) await this.passTo(room, uid)
    await this.settle(room)
    this.countTogether(room)
    this.send(socket, { type: 'hello', now, room: this.view(room), log: this.log })
    await this.commit(room)
  }

  /** Ends a connection that is not wanted any more, so that its closing means nothing. */
  private dismiss(socket: Socket, reason: ClosedReason) {
    socket.serializeAttachment(null)
    this.send(socket, { type: 'closed', reason })
    socket.close(4001, reason)
  }

  private async passTo(room: RoomState, uid: string) {
    room.owner = uid
    room.ownerAwaySince = null
    room.noVoice = room.noVoice.filter((other) => other !== uid)
    await this.write(room, { kind: 'owner', uid })
  }

  private async passOn(room: RoomState) {
    const [next] = Object.entries(room.members).toSorted(([, a], [, b]) => a.joinedAt - b.joinedAt)
    if (next) await this.passTo(room, next[0])
  }

  private async depart(room: RoomState, uid: string, kind: 'left' | 'removed') {
    const member = room.members[uid]
    if (!member) return
    delete room.members[uid]
    await this.write(room, { kind, uid, name: member.name })
    if (uid === room.owner) room.ownerAwaySince ??= this.now()
    if (Object.keys(room.members).length === 0) {
      room.emptyAt = this.now()
      // Nobody watches: the film waits where it is.
      if (room.play.phase === 'playing' || room.play.phase === 'holding') {
        this.set(room, 'paused', timeAt(room.play, this.now()))
      }
    }
    await this.settle(room)
  }

  async closed(socket: Socket): Promise<void> {
    const uid = this.uidOf(socket)
    const room = await this.load()
    const member = room?.members[uid]
    if (!room || !member) return
    if (this.sockets().some((other) => other !== socket && this.uidOf(other) === uid)) return
    member.lostAt = this.now()
    if (uid === room.owner) room.ownerAwaySince ??= member.lostAt
    await this.state.storage.put('room', room)
    await this.schedule(room)
  }

  async alarm(): Promise<void> {
    const room = await this.load()
    if (!room) return
    const now = this.now()
    for (const socket of this.sockets()) {
      const { openedAt = 0 } = (socket.deserializeAttachment() ?? {}) as { openedAt?: number }
      const pinged = this.state.getWebSocketAutoResponseTimestamp(socket)?.getTime() ?? 0
      if (now - Math.max(openedAt, pinged) < DEAD_MS) continue
      socket.close(4002, 'No answer')
      const member = room.members[this.uidOf(socket)]
      if (member) member.lostAt ??= now
    }
    // A deploy restarted the object and somebody hasn't returned: no close event told about it.
    const here = new Set(this.sockets().map(this.uidOf))
    for (const [uid, member] of Object.entries(room.members)) {
      if (!here.has(uid)) member.lostAt ??= now
    }

    let changed = false
    for (const [uid, { lostAt }] of Object.entries(room.members)) {
      if (lostAt === null || now < lostAt + GRACE_MS) continue
      await this.depart(room, uid, 'left')
      changed = true
    }
    if (room.emptyAt !== null && now >= room.emptyAt + EMPTY_MS) return this.forget()
    const away = room.ownerAwaySince
    if (away !== null && room.emptyAt === null && now >= away + OWNER_GRACE_MS) {
      await this.passOn(room)
      changed = true
    }
    if (changed) return this.commit(room)
    await this.state.storage.put('room', room)
    await this.schedule(room)
  }

  private async forget() {
    this.room = null
    this.log = []
    await this.state.storage.deleteAll()
  }

  // ---------- the video ----------

  /** `lead`: everybody stands and is to start at the same moment. */
  private set(room: RoomState, phase: RoomPhase, at: number, lead = false) {
    const since = this.now() + (lead ? LEAD_MS : 0)
    room.play = { phase, at: Math.max(0, at), since, seq: room.play.seq + 1 }
    room.waitSince = phase === 'holding' ? this.now() : null
  }

  private skipAt(room: RoomState): number | null {
    if (room.waitSince === null) return null
    if (room.play.phase === 'holding') return room.waitSince + HOLD_MS
    // Alone there is nobody to wait for but those who haven't come yet.
    const alone = Object.keys(room.members).length < 2
    return room.play.phase === 'waiting' ? room.waitSince + (alone ? 0 : WAIT_MS) : null
  }

  private stalled = (room: RoomState) =>
    Object.entries(room.members).filter(
      ([, member]) => member.status === 'stalled' && this.now() >= member.patientUntil,
    )

  /** What follows by itself from who is here and how their players are. */
  private async settle(room: RoomState) {
    const members = Object.values(room.members)
    const { phase, at } = room.play
    if (phase === 'waiting') {
      const ready = members.filter((member) => member.status !== 'loading').length
      if (ready === 0) room.waitSince = null
      else if (ready === members.length && (members.length > 1 || room.started)) {
        await this.begin(room)
      } else room.waitSince ??= this.now()
    } else if (phase === 'holding' && this.stalled(room).length === 0) {
      this.set(room, members.length > 0 ? 'playing' : 'paused', at, true)
    }
  }

  /** The film really goes: everybody is ready, or those who are don't wait any longer. */
  private async begin(room: RoomState) {
    this.set(room, 'playing', room.play.at, true)
    room.started = true
    await this.write(room, { kind: 'started' })
  }

  private async report(room: RoomState, uid: string, message: Record<string, unknown>) {
    const member = room.members[uid]
    const at = readSeconds(message.at)
    const { status } = message
    if (!member || message.take !== room.take || at === null) return false
    if (status !== 'loading' && status !== 'ready' && status !== 'stalled') return false
    const length = readSeconds(message.length) ?? member.length
    const before = member.status
    if (status === before && length === member.length) return false
    member.status = status
    member.length = length

    const { phase } = room.play
    const patient = this.now() < member.patientUntil
    if (status === 'stalled' && before === 'ready' && phase === 'playing' && !patient) {
      const common = timeAt(room.play, this.now())
      const last = this.lastEvent()
      this.set(room, 'holding', Math.max(common - MAX_BACK_S, Math.min(common, at)))
      if (last?.kind !== 'hold' || last.uid !== uid) {
        await this.write(room, { kind: 'hold', uid, at: room.play.at })
      }
    }
    await this.settle(room)
    return true
  }

  /**
   * Goes on, or waits first for somebody whose video is standing. At once: the one who pressed
   * play is playing already, and every moment the others lose here stays between them.
   */
  private resume(room: RoomState, at: number) {
    this.set(room, this.stalled(room).length > 0 ? 'holding' : 'playing', at)
  }

  private async skip(room: RoomState): Promise<boolean> {
    const allowedAt = this.skipAt(room)
    if (allowedAt === null || this.now() < allowedAt) return false
    const { phase, at } = room.play
    for (const member of Object.values(room.members)) {
      if (member.status !== 'ready') member.patientUntil = this.now() + PATIENCE_MS
    }
    if (phase === 'waiting') await this.begin(room)
    else this.set(room, 'playing', at, true)
    return true
  }

  private async control(
    room: RoomState,
    uid: string,
    action: 'play' | 'pause' | 'seek',
    message: Record<string, unknown>,
  ): Promise<boolean> {
    const at = readSeconds(message.at)
    if (at === null || message.seq !== room.play.seq) return false
    const { phase } = room.play
    if (phase === 'waiting') return action === 'play' && this.skip(room)
    const last = this.lastEvent()
    const from = timeAt(room.play, this.now())
    if (phase === 'ended') {
      if (action === 'pause') return false
      // The players may have gone on to the next episode by themselves: open this one again.
      const to = action === 'seek' ? at : 0
      this.reopen(room, to)
      await this.write(room, { kind: 'seek', uid, from, to })
      return true
    }

    if (action === 'seek') {
      this.set(room, phase, at)
      const now = this.now()
      if (last?.kind === 'seek' && last.uid === uid && now - last.ts < SAME_SEEK_MS) {
        await this.save({ ...last, to: at, ts: now })
      } else await this.write(room, { kind: 'seek', uid, from, to: at })
      return true
    }
    if (action === 'pause') {
      if (phase !== 'playing' && phase !== 'holding') return false
      this.set(room, 'paused', at)
      await this.write(room, { kind: 'pause', uid, at })
      return true
    }
    if (phase !== 'paused') return false
    this.resume(room, at)
    if (last?.kind === 'pause' && last.uid === uid && last.back === undefined) {
      await this.save({ ...last, back: Math.round((this.now() - last.ts) / 1000) })
    } else await this.write(room, { kind: 'play', uid, at })
    return true
  }

  /** Everybody's player starts over from this second, and the film waits for all of them. */
  private reopen(room: RoomState, at: number) {
    room.take++
    for (const member of Object.values(room.members)) {
      member.status = 'loading'
      member.length = null
    }
    this.set(room, 'waiting', at)
  }

  private async open(room: RoomState, uid: string, message: Record<string, unknown>) {
    const episode = readEpisode(message.episode)
    if ((room.video.episode === null) !== (episode === null)) return false
    const translation =
      uid === room.owner ? readTranslation(message.translation) : room.video.translation
    const { episode: now, translation: voice } = room.video
    const same = now?.season === episode?.season && now?.episode === episode?.episode
    const over = room.play.phase === 'ended'
    if (same && translation === voice && !over) return false
    const at = same && !over ? timeAt(room.play, this.now()) : 0
    room.video = { ...room.video, episode, translation }
    this.reopen(room, at)
    await this.write(room, { kind: 'video', uid, episode, translation })
    return true
  }

  // ---------- messages ----------

  async message(socket: Socket, data: unknown): Promise<void> {
    if (typeof data !== 'string' || data.length > MAX_MESSAGE) return
    let message: Record<string, unknown> | null
    try {
      message = JSON.parse(data) as Record<string, unknown> | null
    } catch {
      return
    }
    const uid = this.uidOf(socket)
    const room = await this.load()
    if (!message || typeof message !== 'object' || !room?.members[uid]) return
    if (message.type === 'time') {
      const id = Number(message.id)
      return this.send(socket, { type: 'time', id, now: this.now() })
    }
    if (message.type === 'signal') return this.signal(room, uid, message)
    if (message.type === 'text') return this.say(room, uid, message.text)
    if (message.type === 'leave') {
      this.dismiss(socket, 'closed')
      await this.depart(room, uid, 'left')
      // On purpose, so nobody waits for the owner to return.
      if (uid === room.owner) await this.passOn(room)
      return this.commit(room)
    }
    if (message.type === 'close' && uid === room.owner) {
      for (const other of this.sockets()) this.dismiss(other, 'closed')
      return this.forget()
    }
    if (await this.act(room, uid, message)) return this.commit(room)
    // Refused or late: the page has to know how things really are.
    this.send(socket, { type: 'room', now: this.now(), room: this.view(room) })
  }

  /** Returns whether anything has changed. */
  private async act(
    room: RoomState,
    uid: string,
    message: Record<string, unknown>,
  ): Promise<boolean> {
    const { type } = message
    const owner = uid === room.owner
    const controls = canControl({ owner: room.owner, people: this.view(room).people }, uid)
    switch (type) {
      case 'status':
        return this.report(room, uid, message)
      case 'play':
      case 'pause':
      case 'seek':
        return controls && this.control(room, uid, type, message)
      case 'skip':
        return controls && this.skip(room)
      case 'video':
        return controls && this.open(room, uid, message)
      case 'ended':
        if (message.take !== room.take || room.play.phase !== 'playing') return false
        this.set(room, 'ended', timeAt(room.play, this.now()))
        await this.write(room, { kind: 'ended' })
        return true
      case 'remove': {
        const other = String(message.uid)
        if (!owner || other === uid || !room.members[other]) return false
        room.removed.push(other)
        for (const socket of this.sockets()) {
          if (this.uidOf(socket) === other) this.dismiss(socket, 'removed')
        }
        await this.depart(room, other, 'removed')
        return true
      }
      case 'voice-allowed':
        if (!owner || typeof message.on !== 'boolean' || message.on === room.voice) return false
        room.voice = message.on
        if (!message.on) for (const member of Object.values(room.members)) member.voice = null
        return true
      case 'mute': {
        const other = String(message.uid)
        const voice = room.members[other]?.voice
        if (!owner || other === uid || !voice || voice.muted) return false
        voice.muted = true
        for (const socket of this.sockets()) {
          if (this.uidOf(socket) === other) this.send(socket, { type: 'muted' })
        }
        return true
      }
      case 'voice-access': {
        const other = String(message.uid)
        const member = room.members[other]
        const closed = room.noVoice.includes(other)
        if (!owner || other === uid || !member || message.on !== closed) return false
        room.noVoice = room.noVoice.filter((known) => known !== other)
        if (!closed) {
          room.noVoice.push(other)
          member.voice = null
        }
        return true
      }
      case 'voice': {
        const member = room.members[uid]
        const state = message.state as Partial<VoiceState> | null | undefined
        if (!member || (state && (!room.voice || room.noVoice.includes(uid)))) return false
        member.voice = state ? { muted: state.muted === true } : null
        return true
      }
      default:
        return false
    }
  }

  private async say(room: RoomState, uid: string, value: unknown) {
    const text = typeof value === 'string' ? value.trim().slice(0, MAX_TEXT) : ''
    const now = this.now()
    const recent = (this.texts.get(uid) ?? []).filter((time) => now - time < TEXTS_MS)
    if (!text || recent.length >= MAX_TEXTS) return
    this.texts.set(uid, [...recent, now])
    await this.write(room, { kind: 'text', uid, text })
    await this.state.storage.put('room', room)
  }

  private signal(room: RoomState, from: string, { to, data }: Record<string, unknown>) {
    if (!room.voice || typeof to !== 'string' || !room.members[to]) return
    if (room.noVoice.includes(from) || room.noVoice.includes(to)) return
    for (const socket of this.sockets()) {
      if (this.uidOf(socket) === to) this.send(socket, { type: 'signal', from, data })
    }
  }
}
