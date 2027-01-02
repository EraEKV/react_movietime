// The one line under the video: what is going on in the room right now. Only the most important
// thing is said, so the line never grows.
import { ALL_CONTROL, type RoomEntry, type RoomPerson, type RoomView } from '../../api/_lib/room'
import type { PlayerView } from './roomSync'

/** News stays this long, then the line goes back to what lasts. */
const NEWS_MS = 8000
/** Long enough to notice that the film has jumped and to take it back. */
const BACK_MS = 12_000
const MESSAGE_MS = 6000
const REFUSED_MS = 5000
/** Versions of one film differ by a second or two anyway. */
const SAME_LENGTH_S = 3

type Event = Exclude<RoomEntry, { kind: 'text' }>
type Message = Extract<RoomEntry, { kind: 'text' }>

export type RoomLine =
  | {
      kind: 'lost' | 'connecting' | 'tap' | 'loading' | 'holdYou' | 'ended' | 'paused' | 'watching'
    }
  /** Ready and alone: the film starts when they say so. */
  | { kind: 'alone' }
  /** `skip`: it has taken long enough to offer not to wait. */
  | { kind: 'waiting' | 'hold'; names: string[]; skip: boolean }
  | { kind: 'refused'; name: string }
  | { kind: 'version'; translation: string | null }
  | { kind: 'message'; entry: Message }
  /** `back`: the second to return to after somebody's seek. */
  | { kind: 'event'; entry: Event; back: number | null }

export interface LineInput {
  status: 'connecting' | 'open' | 'lost' | 'refused' | 'closed'
  room: RoomView | null
  log: readonly RoomEntry[]
  me: string
  view: PlayerView
  /** Server time, ms. */
  now: number
  /** When this person last pressed something they may not; server time. */
  refusedAt: number
  /** The chat is not on the screen. */
  chatHidden: boolean
}

export const ownerOf = (room: RoomView): RoomPerson | undefined =>
  room.people.find((person) => person.uid === room.owner)

const isEvent = (entry: RoomEntry): entry is Event => entry.kind !== 'text'

export function roomLine(input: LineInput): RoomLine {
  const { status, room, log, me, view, now, refusedAt, chatHidden } = input
  if (status === 'lost') return { kind: 'lost' }
  if (!room) return { kind: 'connecting' }
  if (view === 'tap') return { kind: 'tap' }

  const { phase } = room.play
  const controls = room.people.length <= ALL_CONTROL || room.owner === me
  const skip = controls && room.skipAt !== null && now >= room.skipAt
  const others = (wanted: (person: RoomPerson) => boolean) =>
    room.people.filter((person) => person.uid !== me && wanted(person)).map(({ name }) => name)

  if (view === 'loading' && phase !== 'ended') return { kind: 'loading' }
  if (phase === 'waiting') {
    if (room.people.length < 2) return { kind: 'alone' }
    const names = others((person) => person.status === 'loading')
    if (names.length > 0) return { kind: 'waiting', names, skip }
  }
  if (phase === 'holding') {
    if (view === 'stalled') return { kind: 'holdYou' }
    const names = others((person) => person.status === 'stalled')
    if (names.length > 0) return { kind: 'hold', names, skip }
  }
  if (now - refusedAt < REFUSED_MS) return { kind: 'refused', name: ownerOf(room)?.name ?? '' }

  const latest = log[log.length - 1]
  if (chatHidden && latest?.kind === 'text' && latest.uid !== me && now - latest.ts < MESSAGE_MS) {
    return { kind: 'message', entry: latest }
  }
  if (phase === 'ended') return { kind: 'ended' }

  const event = log.findLast(isEvent)
  if (event?.kind === 'seek' && now - event.ts < BACK_MS) {
    return { kind: 'event', entry: event, back: controls ? event.from : null }
  }
  // "Waiting for" has just said it better.
  if (event && event.kind !== 'hold' && event.kind !== 'pause' && now - event.ts < NEWS_MS) {
    return { kind: 'event', entry: event, back: null }
  }
  if (phase === 'paused') {
    const pause = log.findLast((entry) => entry.kind === 'pause' || entry.kind === 'video')
    return pause?.kind === 'pause'
      ? { kind: 'event', entry: pause, back: null }
      : { kind: 'paused' }
  }
  if (event?.kind === 'pause' && event.back !== undefined) {
    const wentOnAt = event.ts + event.back * 1000
    if (now - wentOnAt < NEWS_MS) return { kind: 'event', entry: event, back: null }
  }

  const mine = room.people.find((person) => person.uid === me)?.length ?? null
  const common = ownerOf(room)?.length ?? null
  if (mine !== null && common !== null && Math.abs(mine - common) > SAME_LENGTH_S) {
    return { kind: 'version', translation: room.video.translation }
  }
  return { kind: 'watching' }
}

/** 2530 → "42:10", 3662 → "1:01:02", like the player's own clock. */
export function clockTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds))
  const two = (value: number) => String(value).padStart(2, '0')
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor((whole % 3600) / 60)
  return hours > 0 ? `${hours}:${two(minutes)}:${two(whole % 60)}` : `${minutes}:${two(whole % 60)}`
}
