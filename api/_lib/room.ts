// Watching together: what a room is and what the browser and the Worker say to each other about
// it (worker/room.ts decides, src/services/roomService.ts asks). Every message is JSON with a
// `type`; a side ignores types it doesn't know, like in live.ts.

export const ROOM_PATH = '/api/room'
/** Sent as the WebSocket subprotocol, followed by the Firebase token (see live.ts). */
export const ROOM_PROTOCOL = 'movietime.room'

export const MAX_PEOPLE = 5
/** Up to this many people everybody controls the video, with more only the owner. */
export const ALL_CONTROL = 3
export const MAX_TEXT = 500
/** After this long the film can start without those who are still loading. */
export const WAIT_MS = 30_000
/** After this long the film can go on without the one whose video doesn't load. */
export const HOLD_MS = 20_000

/** `movie_603` or `tv_1399`, as everywhere in the app. */
const MEDIA_KEY = /^(movie|tv)_\d{1,9}$/
const ROOM_ID = /^[A-Za-z0-9]{20}$/
export const isRoomId = (value: unknown): value is string =>
  typeof value === 'string' && ROOM_ID.test(value)

export interface RoomEpisode {
  season: number
  episode: number
}

/** What is watched. Everybody loads the addresses of the players themselves, by `kpId`. */
export interface RoomVideo {
  mediaKey: string
  /** In the language of whoever opened the room: for invitations, the page shows its own. */
  title: string
  kpId: number
  /** Null for a film. */
  episode: RoomEpisode | null
  /** The voice-over of whoever runs the room; null leaves it to the player. */
  translation: string | null
}

export interface RoomCard {
  name: string
  photoURL: string | null
  avatar: unknown
}

/**
 * - `loading`: the film hasn't begun to move yet (an advert, a slow network);
 * - `ready`: the player works and follows the room;
 * - `stalled`: it should be playing, but its time stands still.
 */
export type PlayerStatus = 'loading' | 'ready' | 'stalled'

export interface RoomPerson extends RoomCard {
  uid: string
  status: PlayerStatus
  /** Real length of the video, seconds: another one means another version. */
  length: number | null
  voice: VoiceState | null
  /** Whoever runs the room has closed the call for this person. */
  noVoice: boolean
}

/** Invited and not here yet. */
export interface RoomGuest extends RoomCard {
  uid: string
  /** Who has invited them last: only a friend may remind them. */
  by: string
  /** Server time, ms. */
  at: number
}

/** The same person gets an invitation or a reminder at most this often. */
export const INVITE_AGAIN_MS = 60_000

/** In the call; null on a person means they are not. */
export interface VoiceState {
  muted: boolean
}

/**
 * - `waiting`: before the start, until everybody is ready;
 * - `holding`: paused by itself, because somebody's video has stopped to load;
 * - `ended`: the episode or the film is over.
 */
export type RoomPhase = 'waiting' | 'playing' | 'paused' | 'holding' | 'ended'

export interface RoomPlay {
  phase: RoomPhase
  /** Seconds into the video at the moment `since`. */
  at: number
  /** Server time, ms. While playing, the video is at `at` plus what has passed since. */
  since: number
  /** Grows with every change, so a command made before one it didn't know about is dropped. */
  seq: number
}

export interface RoomView {
  id: string
  video: RoomVideo
  /** Grows when the video has to be opened again: another episode or voice-over. */
  take: number
  owner: string
  people: RoomPerson[]
  play: RoomPlay
  /** When the film may start or go on without the others; null while nobody is waited for. */
  skipAt: number | null
  /** The call is allowed in this room. */
  voice: boolean
  /** Since when there are at least two people, server time; null while somebody is alone. */
  togetherSince?: number | null
  /** Who has a ticket and hasn't come, the first invited first. */
  awaited?: RoomGuest[]
}

interface EntryBase {
  id: number
  /** Who did it; empty for what happened by itself. */
  uid: string
  name: string
  /** Server time, ms. */
  ts: number
}
export type RoomEntry = EntryBase &
  (
    | { kind: 'text'; text: string }
    | { kind: 'created' | 'joined' | 'left' | 'removed' | 'owner' | 'started' | 'ended' }
    /** `back`: how many seconds later the same person went on. */
    | { kind: 'pause'; at: number; back?: number }
    | { kind: 'play'; at: number }
    | { kind: 'seek'; from: number; to: number }
    | { kind: 'hold'; at: number }
    | { kind: 'video'; episode: RoomEpisode | null; translation: string | null }
  )

/** Why somebody can't be in the room. */
export type RefusedReason = 'gone' | 'full' | 'removed'
export type ClosedReason = 'closed' | 'removed' | 'elsewhere'

export type RoomServerMessage =
  /** Right after connecting: everything there is. */
  | { type: 'hello'; now: number; room: RoomView; log: RoomEntry[] }
  | { type: 'room'; now: number; room: RoomView }
  /** New lines of the log, or known ones that have changed (same id). */
  | { type: 'log'; entries: RoomEntry[] }
  | { type: 'time'; id: number; now: number }
  | { type: 'refused'; reason: RefusedReason }
  | { type: 'closed'; reason: ClosedReason }
  | { type: 'signal'; from: string; data: unknown }
  /** Whoever runs the room has turned this person's microphone off. */
  | { type: 'muted' }

export type RoomClientMessage =
  /** To learn the difference between the two clocks. */
  | { type: 'time'; id: number }
  | { type: 'status'; take: number; status: PlayerStatus; at: number; length: number | null }
  | { type: 'play' | 'pause' | 'seek'; seq: number; at: number }
  /** Start, or go on, without those who aren't ready. */
  | { type: 'skip' }
  | { type: 'ended'; take: number }
  | { type: 'video'; episode: RoomEpisode | null; translation: string | null }
  | { type: 'text'; text: string }
  | { type: 'remove'; uid: string }
  | { type: 'voice-allowed'; on: boolean }
  /** Turns somebody's microphone off. Only they can turn it on again. */
  | { type: 'mute'; uid: string }
  /** Closes the call for one person, or opens it again. */
  | { type: 'voice-access'; uid: string; on: boolean }
  | { type: 'voice'; state: VoiceState | null }
  /** Passed on as it is: the browsers agree with each other how to connect the call. */
  | { type: 'signal'; to: string; data: unknown }
  | { type: 'leave' }
  | { type: 'close' }

/** What the page shows before somebody comes in. */
export interface RoomPeek {
  video: RoomVideo
  owner: string
  /** The others: whoever asks isn't among them. */
  people: string[]
  full: boolean
  /** Whoever asks is in the room already, in another window or a moment ago. */
  inside?: boolean
}

export const canControl = (room: Pick<RoomView, 'owner' | 'people'>, uid: string): boolean =>
  room.people.length <= ALL_CONTROL || room.owner === uid

/** Where the video is at `now` (server time). */
export const timeAt = (play: RoomPlay, now: number): number =>
  play.phase === 'playing' ? play.at + Math.max(0, now - play.since) / 1000 : play.at

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null
const isCount = (value: unknown, max: number): value is number =>
  Number.isInteger(value) && Number(value) >= 0 && Number(value) <= max

export function readEpisode(value: unknown): RoomEpisode | null {
  if (!isRecord(value)) return null
  const { season, episode } = value
  return isCount(season, 1000) && isCount(episode, 10_000) ? { season, episode } : null
}

export const readTranslation = (value: unknown): string | null =>
  typeof value === 'string' && value.length > 0 && value.length <= 120 ? value : null

/** What to open, from a request; null when it isn't what the app sends. */
export function readVideo(value: unknown): RoomVideo | null {
  if (!isRecord(value)) return null
  const { mediaKey, title, kpId } = value
  if (typeof mediaKey !== 'string' || !MEDIA_KEY.test(mediaKey)) return null
  if (typeof title !== 'string' || !title.trim() || title.length > 300) return null
  if (!isCount(kpId, 1e10) || kpId === 0) return null
  const episode = readEpisode(value.episode)
  // A series without an episode: nobody could tell what the others are watching.
  if (mediaKey.startsWith('tv') !== (episode !== null)) return null
  const translation = readTranslation(value.translation)
  return { mediaKey, title: title.trim().slice(0, 120), kpId, episode, translation }
}

/** Seconds into a video, from a message. */
export const readSeconds = (value: unknown): number | null =>
  typeof value === 'number' && value >= 0 && value < 100_000 ? value : null
